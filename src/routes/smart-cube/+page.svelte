<script lang="ts">
    import { onMount } from "svelte";
    import { Shuffle } from "lucide-svelte";
    import CubeConnector from "$lib/components/smart-cube/cube-connector.svelte";
    import LiveCube from "$lib/components/smart-cube/live-cube.svelte";
    import {
        DEFAULT_MOUNT,
        findHold,
        MOUNT_POSES,
        nearestHold,
        solveMount,
        ViewTracker,
        type Face,
        type Mount,
        type Quat,
    } from "$lib/smart-cube/orientation";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { MAX_LABEL_LENGTH, type SavedCube } from "$lib/smart-cube/saved-cubes";
    import { ScrambleTracker, type ScrambleProgress } from "$lib/smart-cube/scramble-tracker";
    import { COLOR_NAMES, holdName, smartCube, SOLVED } from "$lib/smart-cube/session.svelte";
    import { ScrambleQueue } from "$lib/timer/scrambles";

    const MAX_UNDO = 4;

    let copied = $state<string | null>(null);

    let renaming = $state<string | null>(null);
    let labelDraft = $state("");
    let removing = $state<string | null>(null);

    function startRename(saved: SavedCube) {
        removing = null;
        renaming = saved.name;
        labelDraft = saved.label;
    }

    function saveLabel(event: SubmitEvent) {
        event.preventDefault();
        if (renaming) smartCube.change(renaming, { label: labelDraft.trim() || renaming });
        renaming = null;
    }

    function removeCube(saved: SavedCube) {
        smartCube.remove(saved.name);
        removing = null;
    }

    const lastUsedText = (time: number) =>
        new Date(time).toLocaleDateString("zh-TW", { year: "numeric", month: "numeric", day: "numeric" });

    const focusField = (node: HTMLInputElement) => node.select();

    let cube: LiveCube;
    const view = new ViewTracker(DEFAULT_MOUNT);
    let seen = $state({ up: "U" as Face, front: "F" as Face });
    let hasGyro = $state(false);
    let calibrated = $state(false);
    let mountSamples = $state<Quat[] | null>(null);
    let mountProblem = $state(false);

    const queue = new ScrambleQueue();
    let tracker: ScrambleTracker | null = null;
    let tokens = $state<string[]>([]);
    let progress = $state<ScrambleProgress | null>(null);
    let scrambleFailed = $state(false);
    let startedUnsolved = $state(false);

    const seenName = $derived(holdName(seen.up, seen.front));
    const guidance = $derived.by(() => {
        if (smartCube.status !== "connected") return "連線後，畫面會跟著你手上的魔方轉。";
        if (!progress) return "";
        if (progress.finished) return "打亂完成。";
        if (startedUnsolved && !progress.hold) return "先把魔方還原，再照打亂轉，用你習慣的方向拿就好。";
        if (progress.undo.length > MAX_UNDO) return "跟打亂差太多了，還原後從頭轉一次。";
        if (progress.offTrack && progress.undo.length > 0) return `轉錯了，先轉 ${progress.undo.join(" ")} 回來。`;
        if (progress.offTrack) return "這一步跟打亂不一樣，先轉回去。";
        if (startedUnsolved) return "魔方在打亂前還沒還原，照著轉完會跟打亂的結果不同。";
        if (progress.hold) return "照著打亂繼續轉。";
        return "用你習慣的方向拿，照打亂轉前幾步，就會認出哪個顏色朝上。";
    });

    async function newScramble() {
        try {
            tracker = new ScrambleTracker(await queue.take());
            tokens = tracker.tokens;
            progress = tracker.progress;
            startedUnsolved = false;
            scrambleFailed = false;
        } catch {
            scrambleFailed = true;
        }
    }

    function prepareScramble() {
        if (!tracker) return;
        if (progress?.finished) {
            newScramble();
            return;
        }
        tracker.restart();
        progress = tracker.progress;
        startedUnsolved = false;
    }

    function updateView() {
        cube.orient(view.view);
        const { up, front } = nearestHold(view.view);
        if (up !== seen.up || front !== seen.front) seen = { up, front };
    }

    function receiveGyro(raw: Quat) {
        if (!hasGyro) smartCube.write(`陀螺儀開始傳送：${describe(raw)}`);
        hasGyro = true;
        view.feed(raw, performance.now());
        updateView();
    }

    function checkRest() {
        if (view.settle(performance.now())) updateView();
        if (!view.rest(performance.now())) return;
        updateView();
        smartCube.write(`平放校平，陀螺儀 ${describe(view.raw)}`);
    }

    const describe = (raw: Quat | null) => raw?.map((part) => part.toFixed(3)).join(" ") ?? "沒有資料";

    function followScramble(move: string) {
        if (!tracker) return;
        const known = progress?.hold ?? null;
        const { confirmed } = tracker.turn(move);
        progress = tracker.progress;
        const hold = progress.hold;
        if (!confirmed || !hold) {
            view.followHand();
            return;
        }
        view.calibrate(hold.quat, hold !== known);
        updateView();
        calibrated = true;
        if (hold !== known) smartCube.write(`打亂校正：${holdName(hold.up, hold.front)}，陀螺儀 ${describe(view.raw)}`);
    }

    function resetView() {
        view.calibrate(findHold("U", "F").quat, true);
        updateView();
        calibrated = true;
        smartCube.write(`手動校正：白上綠前，陀螺儀 ${describe(view.raw)}`);
    }

    function useMount(mount: Mount) {
        view.use(mount);
        updateView();
    }

    function recordMountPose() {
        if (!mountSamples || !view.raw) return;
        const samples = [...mountSamples, view.raw];
        const pose = MOUNT_POSES[samples.length - 1];
        smartCube.write(`軸向姿勢 ${holdName(pose.up, pose.front)}：${describe(view.raw)}`);
        if (samples.length < MOUNT_POSES.length) {
            mountSamples = samples;
            return;
        }
        const mount = solveMount(samples);
        smartCube.write(`軸向結果：${JSON.stringify(mount)}`);
        mountProblem = !mount;
        mountSamples = mount ? null : [];
        if (!mount) return;
        useMount(mount);
        view.calibrate(pose.quat, true);
        updateView();
        calibrated = true;
        smartCube.change(smartCube.name, { mount });
    }

    const startMount = () => useMount(smartCube.current?.mount ?? DEFAULT_MOUNT);

    onMount(() => {
        newScramble();
        if (smartCube.status === "connected") startMount();
        const restTimer = setInterval(checkRest, 200);
        const stop = smartCube.listen({
            onturn: receive,
            ongyro: receiveGyro,
            onconnect: startMount,
            ondisconnect: () => {
                hasGyro = false;
                calibrated = false;
                mountSamples = null;
            },
        });
        return () => {
            clearInterval(restTimer);
            stop();
        };
    });

    function receive(message: CubeMessage, before: string) {
        if (message.moves.length > 0 && !progress?.started) startedUnsolved = before !== SOLVED;
        cube.show(message.facelets, message.moves.map(({ move }) => move));
        for (const { move } of message.moves) followScramble(move);
        if (message.facelets === SOLVED) prepareScramble();
    }

    const logText = $derived(smartCube.log.join("\n"));

    async function copyLog() {
        try {
            await navigator.clipboard.writeText(logText);
            copied = logText;
        } catch {
            smartCube.problem = "無法複製，請直接選取下面的紀錄。";
        }
    }
</script>

<CubeConnector />

{#if smartCube.supported && smartCube.cubes.length > 0 && (smartCube.status === "idle" || smartCube.status === "connected")}
    <details class="mt-6" open={smartCube.status === "idle"}>
        <summary class="cursor-pointer text-sm font-semibold leading-6">我的魔方</summary>
        <ul class="mt-2 divide-y divide-divider rounded-xl border border-divider" data-testid="cubes">
            {#each smartCube.cubes as saved (saved.name)}
                <li class="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                    {#if renaming === saved.name}
                        <form class="flex min-w-0 flex-1 flex-wrap items-center gap-2" onsubmit={saveLabel}>
                            <input
                                class="min-h-11 min-w-0 flex-1 rounded-lg border border-line px-3"
                                aria-label="魔方名稱"
                                bind:value={labelDraft}
                                maxlength={MAX_LABEL_LENGTH}
                                autocomplete="off"
                                use:focusField
                            />
                            <button type="submit" class="button-outline">儲存</button>
                            <button type="button" class="button-outline" onclick={() => (renaming = null)}>取消</button>
                        </form>
                    {:else}
                        <div class="min-w-40 flex-1">
                            <p class="break-words font-semibold leading-6">{saved.label}</p>
                            <p class="text-xs leading-5 text-fg-2">
                                {saved.label === saved.name ? "" : `${saved.name}・`}{lastUsedText(saved.lastUsed)} 用過
                            </p>
                        </div>
                        {#if removing === saved.name}
                            <button type="button" class="button-outline text-errata" onclick={() => removeCube(saved)}>確定移除</button>
                            <button type="button" class="button-outline" onclick={() => (removing = null)}>取消</button>
                        {:else}
                            {#if smartCube.status === "idle"}
                                <button type="button" class="button-brand" onclick={() => smartCube.connect(saved)}>連線</button>
                            {/if}
                            <button type="button" class="button-outline" onclick={() => startRename(saved)}>改名</button>
                            <button type="button" class="button-outline" onclick={() => (removing = saved.name)}>移除</button>
                        {/if}
                    {/if}
                </li>
            {/each}
        </ul>
    </details>
{/if}

<div class="mt-8 flex items-start gap-3 rounded-lg bg-soft py-1.5 pl-4 pr-1.5">
    <p class="alg flex min-w-0 flex-1 flex-wrap gap-x-2.5 py-2.5" data-testid="scramble">
        {#if tokens.length > 0}
            {#each tokens as token, i}
                <span class={progress?.done[i] ? "text-fg-2 line-through decoration-1" : ""}>{token}</span>
            {/each}
        {:else}
            <span class="font-sans text-sm font-normal text-fg-2">{scrambleFailed ? "沒有產生出打亂" : "產生打亂中…"}</span>
        {/if}
    </p>
    <button type="button" class="button-outline" onclick={newScramble}>
        <Shuffle class="size-4" aria-hidden="true" />
        換一組
    </button>
</div>
<p class="mt-2 min-h-6 text-sm leading-6 text-fg-2" role="status" data-testid="guidance">{guidance}</p>

<div class="mt-4">
    <LiveCube bind:this={cube} facelets={smartCube.facelets} label="目前的魔方，{seenName}" />
    {#if smartCube.status === "connected"}
        <p class="text-center text-xl font-semibold leading-7" data-testid="hold">{seenName}</p>
        <p class="mt-1 text-center text-sm leading-6 text-fg-2">
            {calibrated ? "已校正" : "還沒校正，先當作白上綠前"}・電量 {smartCube.battery}%{hasGyro ? "" : "・沒有收到陀螺儀資料"}
        </p>
    {/if}
</div>

{#if smartCube.status === "connected" && hasGyro}
    {#if mountSamples}
        {@const pose = MOUNT_POSES[mountSamples.length]}
        <div class="mt-6 rounded-lg bg-soft px-4 py-4">
            <p class="text-sm text-fg-2">設定軸向 {mountSamples.length + 1} / {MOUNT_POSES.length}</p>
            <p class="mt-1 font-semibold leading-7">
                人不要轉身，把整顆魔方拿成{COLOR_NAMES[pose.up]}色朝上、{COLOR_NAMES[pose.front]}色朝自己
            </p>
            {#if mountProblem && mountSamples.length === 0}
                <p class="mt-1 text-sm text-errata" role="alert">四個姿勢對不起來，請再做一次。</p>
            {/if}
            <div class="mt-3 flex flex-wrap gap-3">
                <button type="button" class="button-brand" onclick={recordMountPose}>拿好了</button>
                <button type="button" class="button-outline" onclick={() => (mountSamples = null)}>取消</button>
            </div>
        </div>
    {:else}
        <div class="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" class="button-alt" onclick={resetView}>白上綠前拿好，按這裡校正</button>
            <button
                type="button"
                class="button-alt"
                onclick={() => {
                    mountProblem = false;
                    mountSamples = [];
                }}>畫面轉的方向不對</button
            >
        </div>
    {/if}
{/if}

{#if smartCube.log.length > 0}
    <details class="mt-10">
        <summary class="cursor-pointer text-sm font-semibold leading-6">連線紀錄{smartCube.mac ? `（MAC ${smartCube.mac}）` : ""}</summary>
        <button type="button" class="button-outline mt-3" onclick={copyLog}>{copied === logText ? "已複製" : "複製紀錄"}</button>
        <pre class="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-soft px-4 py-3 text-xs leading-5">{logText}</pre>
    </details>
{/if}
