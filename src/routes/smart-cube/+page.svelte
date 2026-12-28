<script lang="ts">
    import { onMount } from "svelte";
    import { Bluetooth, Shuffle } from "lucide-svelte";
    import LiveCube from "$lib/components/smart-cube/live-cube.svelte";
    import { canReadAdvertisements, QiyiConnection, requestQiyiCube, revokeCube } from "$lib/smart-cube/qiyi-connection";
    import {
        DEFAULT_MOUNT,
        findHold,
        MOUNT_POSES,
        nearestHold,
        parseMount,
        solveMount,
        ViewTracker,
        type Face,
        type Mount,
        type Quat,
        type Vec3,
    } from "$lib/smart-cube/orientation";
    import { normalizeMac, type CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import {
        changeCube,
        forgetCube,
        loadCubes,
        MAX_LABEL_LENGTH,
        rememberCube,
        storeCubes,
        type SavedCube,
    } from "$lib/smart-cube/saved-cubes";
    import { ScrambleTracker, type ScrambleProgress } from "$lib/smart-cube/scramble-tracker";
    import { ScrambleQueue } from "$lib/timer/scrambles";

    type Status = "idle" | "connecting" | "need-mac" | "connected";

    const MAX_LOG = 500;
    const MAX_UNDO = 4;
    const OLD_MOUNT_KEY = "smart-cube-mount";
    const SOLVED = [..."URFDLB"].map((face) => face.repeat(9)).join("");
    const COLOR_NAMES: Record<Face, string> = { U: "白", R: "紅", F: "綠", D: "黃", L: "橘", B: "藍" };

    let supported = $state<boolean | null>(null);
    let readsAdvertisements = $state(true);
    let status = $state<Status>("idle");
    let problem = $state("");
    let name = $state("");
    let mac = $state("");
    let macDraft = $state("");
    let battery = $state<number | null>(null);
    let facelets = $state(SOLVED);
    let log = $state<string[]>([]);
    let copied = $state(false);

    let connection: QiyiConnection | null = null;
    let attempt = 0;

    let cubes = $state<SavedCube[]>([]);
    let renaming = $state<string | null>(null);
    let labelDraft = $state("");
    let removing = $state<string | null>(null);
    const label = $derived(cubes.find((saved) => saved.name === name)?.label ?? name);

    function keepCubes(next: SavedCube[]) {
        cubes = next;
        if (!storeCubes(next)) problem = "瀏覽器不讓這個網頁儲存資料，下次要重新連線。";
    }

    function startRename(saved: SavedCube) {
        removing = null;
        renaming = saved.name;
        labelDraft = saved.label;
    }

    function saveLabel(event: SubmitEvent) {
        event.preventDefault();
        if (renaming) keepCubes(changeCube(cubes, renaming, { label: labelDraft.trim() || renaming }));
        renaming = null;
    }

    function removeCube(saved: SavedCube) {
        if (status !== "idle" && saved.name === name) reset();
        keepCubes(forgetCube(cubes, saved.name));
        removing = null;
        revokeCube(saved.name).catch((error) => write(`瀏覽器的藍牙授權沒有清掉：${error}`));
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

    const holdName = (up: Face, front: Face) => `${COLOR_NAMES[up]}上${COLOR_NAMES[front]}前`;
    const seenName = $derived(holdName(seen.up, seen.front));
    const guidance = $derived.by(() => {
        if (status !== "connected") return "連線後，畫面會跟著你手上的魔方轉。";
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
        if (!hasGyro) write(`陀螺儀開始傳送：${describe(raw)}`);
        hasGyro = true;
        view.feed(raw, performance.now());
        updateView();
    }

    function checkRest() {
        if (!view.rest(performance.now())) return;
        updateView();
        const level = view.lastingLevel;
        write(`平放校平：陀螺儀 ${describe(view.raw)}，上方 ${level?.join(" ") ?? "不固定"}`);
        const saved = cubes.find((other) => other.name === name);
        if (calibrated && level && saved && saved.level?.join() !== level.join()) keepCubes(changeCube(cubes, name, { level }));
    }

    const describe = (raw: Quat | null) => raw?.map((part) => part.toFixed(3)).join(" ") ?? "沒有資料";

    function followScramble(move: string) {
        if (!tracker) return;
        const known = progress?.hold ?? null;
        const { confirmed } = tracker.turn(move);
        progress = tracker.progress;
        const hold = progress.hold;
        if (!confirmed || !hold) return;
        view.calibrate(hold.quat, hold !== known);
        updateView();
        calibrated = true;
        if (hold !== known) write(`打亂校正：${holdName(hold.up, hold.front)}，陀螺儀 ${describe(view.raw)}`);
    }

    function resetView() {
        view.calibrate(findHold("U", "F").quat, true);
        updateView();
        calibrated = true;
        write(`手動校正：白上綠前，陀螺儀 ${describe(view.raw)}`);
    }

    function useMount(mount: Mount, level: Vec3 | null) {
        view.use(mount, level);
        updateView();
    }

    function recordMountPose() {
        if (!mountSamples || !view.raw) return;
        const samples = [...mountSamples, view.raw];
        const pose = MOUNT_POSES[samples.length - 1];
        write(`軸向姿勢 ${holdName(pose.up, pose.front)}：${describe(view.raw)}`);
        if (samples.length < MOUNT_POSES.length) {
            mountSamples = samples;
            return;
        }
        const mount = solveMount(samples);
        write(`軸向結果：${JSON.stringify(mount)}`);
        mountProblem = !mount;
        mountSamples = mount ? null : [];
        if (!mount) return;
        useMount(mount, null);
        view.calibrate(pose.quat, true);
        updateView();
        calibrated = true;
        keepCubes(changeCube(cubes, name, { mount, level: null }));
    }

    function oldMount(): Mount | null {
        try {
            return parseMount(localStorage.getItem(OLD_MOUNT_KEY));
        } catch {
            return null;
        }
    }

    onMount(() => {
        supported = "bluetooth" in navigator;
        readsAdvertisements = canReadAdvertisements() || /Bluefy/i.test(navigator.userAgent);
        cubes = loadCubes();
        newScramble();
        const restTimer = setInterval(checkRest, 200);
        return () => {
            clearInterval(restTimer);
            connection?.close();
        };
    });

    function write(line: string) {
        const time = new Date().toISOString().slice(11, 23);
        log = [...log, `${time} ${line}`].slice(-MAX_LOG);
        copied = false;
    }

    function receive(message: CubeMessage) {
        battery = message.battery;
        if (message.moves.length > 0 && !progress?.started) startedUnsolved = facelets !== SOLVED;
        facelets = message.facelets;
        cube.show(facelets, message.moves.at(-1)?.move ?? null);
        if (message.moves.length > 0) write(`轉動：${message.moves.map((m) => m.move).join(" ")}`);
        for (const { move } of message.moves) followScramble(move);
        if (facelets === SOLVED) prepareScramble();
    }

    function reset() {
        attempt++;
        connection?.close();
        connection = null;
        status = "idle";
        hasGyro = false;
        calibrated = false;
        mountSamples = null;
    }

    function fail(error: unknown) {
        write(`錯誤：${error}`);
        reset();
        problem =
            error instanceof DOMException && error.name === "NotFoundError"
                ? "沒有選到魔方。轉一下魔方喚醒它，再按一次連線。"
                : `連線失敗：${error instanceof Error ? error.message : error}`;
    }

    function finishHandshake(found: string | null) {
        if (found) {
            mac = found;
            status = "connected";
            write(`交握成功，MAC ${found}`);
            const isNew = !cubes.some((saved) => saved.name === name);
            const remembered = rememberCube(cubes, name, found, Date.now());
            keepCubes(isNew ? changeCube(remembered, name, { mount: oldMount() }) : remembered);
            const saved = cubes.find((other) => other.name === name);
            useMount(saved?.mount ?? DEFAULT_MOUNT, saved?.level ?? null);
        } else {
            status = "need-mac";
            write("魔方沒有回應任何 MAC");
        }
    }

    async function connect(saved: SavedCube | null) {
        const current = ++attempt;
        problem = "";
        battery = null;
        mac = "";
        log = [];
        status = "connecting";
        try {
            const device = await requestQiyiCube(saved?.name ?? null);
            if (current !== attempt) return;
            name = device.name ?? "未命名";
            connection = new QiyiConnection(device, {
                onmessage: receive,
                ongyro: receiveGyro,
                onlog: write,
                ondisconnect: () => {
                    if (status === "connecting") return;
                    reset();
                    problem = "魔方斷線了。";
                },
            });
            const known = saved ?? cubes.find((other) => other.name === name);
            const found = await connection.open(known?.mac ?? null);
            if (current === attempt) finishHandshake(found);
        } catch (error) {
            if (current === attempt) fail(error);
        }
    }

    async function tryMac(event: SubmitEvent) {
        event.preventDefault();
        const typed = normalizeMac(macDraft);
        if (!typed) {
            problem = "MAC 是 12 個十六進位字元，例如 CC:A3:00:00:26:25。";
            return;
        }
        problem = "";
        status = "connecting";
        try {
            finishHandshake(await connection!.handshake([typed]));
        } catch (error) {
            fail(error);
        }
    }

    async function copyLog() {
        try {
            await navigator.clipboard.writeText(log.join("\n"));
            copied = true;
        } catch {
            problem = "無法複製，請直接選取下面的紀錄。";
        }
    }
</script>

{#if supported === false}
    <p class="rounded-lg bg-soft px-4 py-3 leading-7">
        這個瀏覽器不支援藍牙。電腦或 Android 請用 Chrome 或 Edge，iPhone 請用 Bluefy。
    </p>
{:else}
    <div class="flex flex-wrap items-center gap-4">
        {#if status === "idle"}
            <button
                type="button"
                class={cubes.length > 0 ? "button-alt" : "button-brand"}
                disabled={!supported}
                onclick={() => connect(null)}
            >
                <Bluetooth class="size-4" aria-hidden="true" />
                {cubes.length > 0 ? "連接新的魔方" : "連線"}
            </button>
        {:else}
            <button type="button" class="button-alt" onclick={reset}>{status === "connecting" ? "取消" : "中斷連線"}</button>
        {/if}
        <p class="text-sm text-fg-2" role="status">
            {#if status === "connecting"}
                連線中，轉一下魔方喚醒它…
            {:else if status === "connected"}
                已連上 {label}
            {:else if status === "need-mac"}
                藍牙連上了，但魔方沒有回應
            {:else}
                先轉一下魔方喚醒它，並關掉手機上的魔方 APP
            {/if}
        </p>
    </div>
{/if}

{#if supported && !readsAdvertisements && cubes.length === 0 && status !== "connected"}
    <div class="mt-6 rounded-lg bg-soft px-4 py-3 text-sm leading-6">
        <p class="font-semibold">這個瀏覽器還讀不到魔方的位址，只能用猜的</p>
        <ol class="mt-1 list-decimal pl-5">
            <li>
                在網址列貼上 <code class="select-all break-all">chrome://flags/#enable-experimental-web-platform-features</code>
            </li>
            <li>把 Experimental Web Platform features 改成 Enabled，重新啟動瀏覽器</li>
            <li>回到這頁再連線</li>
        </ol>
    </div>
{/if}

{#if problem}
    <p class="mt-4 text-sm text-errata" role="alert">{problem}</p>
{/if}

{#if status === "need-mac"}
    <form class="mt-6 flex flex-wrap items-end gap-3" onsubmit={tryMac}>
        <label class="text-sm font-medium">
            魔方的 MAC 位址
            <input
                class="alg mt-1 block min-h-11 w-56 rounded-lg border border-line px-3"
                bind:value={macDraft}
                placeholder="CC:A3:00:00:26:25"
                autocomplete="off"
            />
        </label>
        <button type="submit" class="button-alt">再試一次</button>
    </form>
{/if}

{#if supported && cubes.length > 0 && (status === "idle" || status === "connected")}
    <details class="mt-6" open={status === "idle"}>
        <summary class="cursor-pointer text-sm font-semibold leading-6">我的魔方</summary>
        <ul class="mt-2 divide-y divide-divider rounded-xl border border-divider" data-testid="cubes">
            {#each cubes as saved (saved.name)}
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
                            {#if status === "idle"}
                                <button type="button" class="button-brand" onclick={() => connect(saved)}>連線</button>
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
    <LiveCube bind:this={cube} facelets={SOLVED} label="目前的魔方，{seenName}" />
    {#if status === "connected"}
        <p class="text-center text-xl font-semibold leading-7" data-testid="hold">{seenName}</p>
        <p class="mt-1 text-center text-sm leading-6 text-fg-2">
            {calibrated ? "已校正" : "還沒校正，先當作白上綠前"}・電量 {battery}%{hasGyro ? "" : "・沒有收到陀螺儀資料"}
        </p>
        {#if hasGyro}
            <p class="text-center text-sm leading-6 text-fg-2">畫面歪掉時，把魔方平放在桌上一秒就會校平。</p>
        {/if}
    {/if}
</div>

{#if status === "connected" && hasGyro}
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

{#if log.length > 0}
    <details class="mt-10">
        <summary class="cursor-pointer text-sm font-semibold leading-6">連線紀錄{mac ? `（MAC ${mac}）` : ""}</summary>
        <button type="button" class="button-outline mt-3" onclick={copyLog}>{copied ? "已複製" : "複製紀錄"}</button>
        <pre class="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-soft px-4 py-3 text-xs leading-5">{log.join("\n")}</pre>
    </details>
{/if}
