<script lang="ts">
    import { onMount } from "svelte";
    import { Bluetooth, Shuffle } from "lucide-svelte";
    import LiveCube from "$lib/components/smart-cube/live-cube.svelte";
    import { canReadAdvertisements, QiyiConnection, requestQiyiCube } from "$lib/smart-cube/qiyi-connection";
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
    } from "$lib/smart-cube/orientation";
    import { normalizeMac, type CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { ScrambleTracker, type ScrambleProgress } from "$lib/smart-cube/scramble-tracker";
    import { ScrambleQueue } from "$lib/timer/scrambles";

    type Status = "idle" | "connecting" | "need-mac" | "connected";

    const MAX_LOG = 500;
    const MOUNT_KEY = "smart-cube-mount";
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

    function updateView() {
        cube.orient(view.view);
        const { up, front } = nearestHold(view.view);
        if (up !== seen.up || front !== seen.front) seen = { up, front };
    }

    function receiveGyro(raw: Quat) {
        if (!hasGyro) write(`陀螺儀開始傳送：${describe(raw)}`);
        hasGyro = true;
        view.feed(raw);
        updateView();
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

    function useMount(mount: Mount) {
        view.mount = mount;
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
        useMount(mount);
        view.calibrate(pose.quat, true);
        updateView();
        calibrated = true;
        try {
            localStorage.setItem(MOUNT_KEY, JSON.stringify(mount));
        } catch {
            write("瀏覽器不讓網頁儲存軸向，下次要重新設定");
        }
    }

    function savedMount(): Mount | null {
        try {
            return parseMount(localStorage.getItem(MOUNT_KEY));
        } catch {
            return null;
        }
    }

    onMount(() => {
        supported = "bluetooth" in navigator;
        readsAdvertisements = canReadAdvertisements() || /Bluefy/i.test(navigator.userAgent);
        const mount = savedMount();
        if (mount) useMount(mount);
        newScramble();
        return () => connection?.close();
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
    }

    function reset() {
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
        } else {
            status = "need-mac";
            write("魔方沒有回應任何 MAC");
        }
    }

    async function connect() {
        problem = "";
        battery = null;
        mac = "";
        log = [];
        status = "connecting";
        try {
            const device = await requestQiyiCube();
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
            finishHandshake(await connection.open());
        } catch (error) {
            fail(error);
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
            <button type="button" class="button-brand" disabled={!supported} onclick={connect}>
                <Bluetooth class="size-4" aria-hidden="true" />
                連線
            </button>
        {:else}
            <button type="button" class="button-alt" onclick={reset} disabled={status === "connecting"}>中斷連線</button>
        {/if}
        <p class="text-sm text-fg-2" role="status">
            {#if status === "connecting"}
                連線中…
            {:else if status === "connected"}
                已連上 {name}
            {:else if status === "need-mac"}
                藍牙連上了，但魔方沒有回應
            {:else}
                先轉一下魔方喚醒它，並關掉手機上的魔方 APP
            {/if}
        </p>
    </div>
{/if}

{#if supported && !readsAdvertisements && status !== "connected"}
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
