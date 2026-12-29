<script lang="ts">
    import { onMount } from "svelte";
    import { Check, Copy, Shuffle } from "lucide-svelte";
    import CubeConnector from "$lib/components/smart-cube/cube-connector.svelte";
    import LiveCube from "$lib/components/cube/live-cube.svelte";
    import { facePart } from "$lib/cube/alg-steps";
    import {
        DEFAULT_MOUNT,
        findHold,
        MOUNT_POSES,
        nearestHold,
        solveMount,
        ViewTracker,
        type Mount,
        type Quat,
    } from "$lib/cube/orientation";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { ScrambleTracker, type ScrambleProgress } from "$lib/smart-cube/scramble-tracker";
    import { COLOR_NAMES, holdName, SOLVED } from "$lib/cube/faces";
    import { smartCube } from "$lib/smart-cube/session.svelte";
    import { ScrambleQueue } from "$lib/scrambles";

    const MAX_UNDO = 4;

    let copied = $state<string | null>(null);

    let cube: LiveCube;
    const view = new ViewTracker(DEFAULT_MOUNT);
    let seenName = $state(holdName("U", "F"));
    let hasGyro = $state(false);
    let mountSamples = $state<Quat[] | null>(null);
    let mountProblem = $state(false);

    const queue = new ScrambleQueue();
    let tracker: ScrambleTracker | null = null;
    let tokens = $state<string[]>([]);
    let progress = $state<ScrambleProgress | null>(null);
    let scrambleFailed = $state(false);
    let startedUnsolved = $state(false);

    const mustSolve = $derived.by(() => {
        if (smartCube.status !== "connected" || !progress || progress.finished) return false;
        return progress.undo.length > MAX_UNDO || (startedUnsolved && !progress.hold);
    });
    const wayBack = $derived(smartCube.status === "connected" && !mustSolve ? (progress?.back ?? null) : null);
    const alert = $derived.by(() => {
        if (mustSolve) return "先把魔方還原";
        if (!wayBack) return "";
        return progress?.undo.length ? `轉回 ${progress.undo.join(" ")}` : "轉錯了";
    });

    $effect(() => cube.pointBack(wayBack && facePart(wayBack.face, wayBack.quarters)));

    let wasWrong = false;
    $effect(() => {
        const wrong = wayBack !== null;
        if (wrong && !wasWrong) cube.shake();
        wasWrong = wrong;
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
        seenName = holdName(up, front);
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
        const confirmed = tracker.turn(move);
        progress = tracker.progress;
        const hold = progress.hold;
        if (!confirmed || !hold) {
            view.followHand();
            return;
        }
        view.calibrate(hold.quat, hold !== known);
        updateView();
        if (hold !== known) smartCube.write(`打亂校正：${holdName(hold.up, hold.front)}，陀螺儀 ${describe(view.raw)}`);
    }

    function resetView() {
        view.calibrate(findHold("U", "F").quat, true);
        updateView();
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
                view.forget();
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
        cube.show(message.facelets, message.moves);
        for (const move of message.moves) followScramble(move);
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

<CubeConnector manage />

<div class="mt-6 flex items-start gap-3 rounded-lg bg-soft py-1.5 pl-4 pr-1.5">
    <p class="alg flex min-w-0 flex-1 flex-wrap gap-x-2.5 py-2.5 transition-opacity {mustSolve ? 'opacity-30' : ''}" data-testid="scramble">
        {#if tokens.length > 0}
            {#each tokens as token, i}
                <span class={progress?.done[i] ? "text-fg-2 line-through decoration-1" : ""}>{token}</span>
            {/each}
        {:else}
            <span class="font-sans text-sm font-normal text-fg-2">{scrambleFailed ? "沒有產生出打亂" : "產生打亂中…"}</span>
        {/if}
    </p>
    <button type="button" class="icon-button bg-white" onclick={newScramble} aria-label="換一組" title="換一組">
        <Shuffle class="size-5" aria-hidden="true" />
    </button>
</div>

<div class="mt-4">
    <LiveCube bind:this={cube} initialFacelets={smartCube.facelets} {alert} label="目前的魔方，{seenName}" />
    {#if smartCube.status === "connected"}
        <p class="text-center text-xl font-semibold leading-7" data-testid="hold">{seenName}</p>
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
        <button type="button" class="icon-button mt-3" onclick={copyLog} aria-label={copied === logText ? "已複製" : "複製紀錄"} title="複製紀錄">
            {#if copied === logText}
                <Check class="size-5" aria-hidden="true" />
            {:else}
                <Copy class="size-5" aria-hidden="true" />
            {/if}
        </button>
        <pre class="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-soft px-4 py-3 text-xs leading-5">{logText}</pre>
    </details>
{/if}
