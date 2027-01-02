<script lang="ts">
    import { onMount, untrack } from "svelte";
    import SolveChecks from "$lib/components/timer/solve-checks.svelte";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { smartCube } from "$lib/smart-cube/session.svelte";
    import { addCheck, loadChecks } from "$lib/timer/check-log";
    import { keepCheck } from "$lib/timer/check-store";
    import { download, zipped } from "$lib/timer/zip";
    import { compare, lastTurnLost, type MadeTurn } from "$lib/timer/cube-check";
    import { clipFormat, clipName, clipRecord, IDLE_CLIP_MS, TAIL_MS, withoutIds } from "$lib/timer/recording";
    import type { Solve } from "$lib/timer/schema";
    import { sidesOf, SolveReader, speedText, VERSION, type Live, type ReaderState, type Reading, type Speed } from "$lib/timer/solver";

    interface Props {
        busy: boolean;
        reading: Reading;
    }

    interface Clip {
        recorder: MediaRecorder;
        parts: Blob[];
        startedAt: number;
        frames: number[];
        done?: { solve: Solve; startAt: number; stopAt: number };
    }

    let { busy, reading = $bindable() }: Props = $props();

    let edges = $state(0);
    let speed = $state.raw<Speed | null>(null);

    const READER_TEXT: Record<ReaderState, string> = {
        warming: "準備中",
        ready: "",
        slow: "辨識會很慢",
        broken: "這個瀏覽器不能辨識",
    };

    let view = $state<HTMLVideoElement>();
    let stream: MediaStream | null = null;
    let clip: Clip | null = null;
    let tail: ReturnType<typeof setTimeout> | undefined;
    let dark: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let reader: SolveReader | null = null;
    let readerState = $state<ReaderState>("warming");
    const status = $derived(READER_TEXT[readerState]);

    let trouble = $state("");
    let files = $state.raw<[string, Blob | (() => Blob)][]>([]);
    let cameras = $state.raw<MediaDeviceInfo[]>([]);
    let chosen = $state("");
    let lines = $state(1080);
    let width = $state(0);
    let height = $state(0);

    const CAMERA_KEY = "cubesheet.timer.camera";

    function usualCamera() {
        try {
            return localStorage.getItem(CAMERA_KEY);
        } catch {
            return null;
        }
    }

    function usualLines() {
        try {
            return LINES.find((n) => String(n) === localStorage.getItem(LINES_KEY)) ?? LINES[0];
        } catch {
            return LINES[0];
        }
    }

    function changeLines(e: Event) {
        const select = e.currentTarget as HTMLSelectElement;
        select.blur();
        lines = Number(select.value);
        try {
            localStorage.setItem(LINES_KEY, select.value);
        } catch {
            return open(chosen || undefined);
        }
        open(chosen || undefined);
    }

    function keepCamera(id: string) {
        const label = cameras.find((camera) => camera.deviceId === id)?.label;
        try {
            if (label) localStorage.setItem(CAMERA_KEY, label);
        } catch {
            return;
        }
    }

    function renewReader() {
        reader?.close();
        if (reading.state === "watching" || reading.state === "working") reading = { state: "failed" };
        readerState = "warming";
        edges = 0;
        reader = new SolveReader(readerTurned, read, (next) => (edges = next), follow);
    }

    async function listCameras() {
        cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
    }

    const ANGLES = ["正面", "左側", "右側", "上方", "下方"];
    const ANGLE_KEY = "cubesheet.timer.camera.angle";
    let angle = $state(ANGLES[0]);

    function changeAngle(e: Event) {
        const select = e.currentTarget as HTMLSelectElement;
        select.blur();
        angle = select.value;
        try {
            localStorage.setItem(ANGLE_KEY, angle);
        } catch {
            return;
        }
    }

    function usualAngle() {
        try {
            return ANGLES.find((name) => name === localStorage.getItem(ANGLE_KEY)) ?? ANGLES[0];
        } catch {
            return ANGLES[0];
        }
    }

    interface Check {
        solve?: Solve;
        startAt: number;
        stopAt: number;
        facelets: string;
        end: string;
        turns: MadeTurn[];
        gyro: number[][];
        result?: Record<string, unknown> & { off: number };
    }

    const EARLY_MS = 300;
    const LATE_MS = 400;
    let check: Check | null = null;
    let checks = $state.raw(loadChecks());
    let checking = $state(false);

    function beginCheck(at: number) {
        const on = smartCube.status === "connected";
        check = on ? { startAt: at, stopAt: Infinity, facelets: smartCube.facelets, end: smartCube.facelets, turns: [], gyro: [] } : null;
    }

    function cubeTurned({ moves, agoMs, facelets }: CubeMessage) {
        if (check && performance.now() < check.stopAt + LATE_MS) check.end = facelets;
        const now = performance.now();
        moves.forEach((move, i) => {
            const at = now - agoMs[i];
            if (check && at > check.startAt - EARLY_MS && at < check.stopAt + LATE_MS) check.turns.push({ move, at: Math.round(at - check.startAt) });
        });
    }

    function cubeMoved(raw: number[]) {
        const at = performance.now();
        if (check && at < check.stopAt + LATE_MS) check.gyro.push([Math.round(at - check.startAt), ...raw.map((part) => Math.round(part * 1e4) / 1e4)]);
    }

    function checked(next: Reading): Reading {
        if (!check?.solve || (next.state !== "done" && next.state !== "failed")) return next;
        const answer = next.state === "done" ? next.answer : { found: false, sure: false };
        const lost = answer.same && check.solve.penalty === "OK" ? lastTurnLost(check.facelets, check.turns) : null;
        const turns = lost ? [...check.turns, { move: lost, at: Math.round(check.stopAt - check.startAt) }] : check.turns;
        const { steps, off, differences } = compare(turns, answer);
        if (!steps) return next;
        const about = { version: VERSION, camera: stream?.getVideoTracks()[0]?.label ?? "", size: `${width} × ${height}`, angle };
        checks = addCheck({ at: Date.now(), ...about, found: answer.found, steps, off });
        check.result = { ...about, steps, off, differences, answer, facelets: check.facelets, turns: check.turns, gyro: check.gyro, lost, end: check.end };
        keepCheck(`${clipName(check.solve.createdAt)}.json`, { solve: check.solve, check: check.result }).catch(console.error);
        if (off) saveFiles();
        return next.state === "done" ? { state: "done", answer: { ...next.answer, off } } : next;
    }

    const LINES = [1080, 720];
    const LINES_KEY = "cubesheet.timer.camera.lines";
    const shapes = () => [...LINES.filter((n) => n <= lines).map((n) => ({ width: { ideal: (n * 16) / 9 }, height: { ideal: n }, frameRate: { ideal: 30 } })), {}];
    const NO_PICTURE_MS = 4000;

    let opening = 0;
    async function open(deviceId?: string, shape = 0) {
        const turn = ++opening;
        clearTimeout(dark);
        close();
        if (!shape) renewReader();
        trouble = "";
        try {
            if (!deviceId) {
                await listCameras();
                deviceId = cameras.find((camera) => camera.label && camera.label === usualCamera())?.deviceId;
            }
            const asked = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: {
                    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: "user" }),
                    ...shapes()[shape],
                },
            });
            if (closed || turn !== opening) return asked.getTracks().forEach((track) => track.stop());
            stream = asked;
        } catch (error) {
            if (closed || turn !== opening) return;
            trouble = error instanceof DOMException && error.name === "NotAllowedError" ? "沒有鏡頭的使用權限" : "鏡頭打不開";
            return;
        }
        const track = stream.getVideoTracks()[0];
        const { deviceId: id } = track.getSettings();
        chosen = id ?? "";
        track.addEventListener("ended", () => {
            if (stream?.getVideoTracks()[0] === track) trouble = "鏡頭中斷了";
        });
        await listCameras();
        if (closed || turn !== opening) return;
        if (view) {
            view.srcObject = stream;
            watch(view);
        }
        begin();
        dark = setTimeout(() => {
            if (turn !== opening || !view || view.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
            if (shape + 1 < shapes().length) open(id, shape + 1);
            else trouble = "鏡頭沒有傳來畫面";
        }, NO_PICTURE_MS);
    }

    function close() {
        clearTimeout(tail);
        clearTimeout(dark);
        if (clip?.done) cut(false);
        else if (clip) discard(clip);
        clip = null;
        stream?.getTracks().forEach((track) => track.stop());
        stream = null;
    }

    let watching = 0;
    function watch(video: HTMLVideoElement) {
        const turn = ++watching;
        const seen: VideoFrameRequestCallback = (now, frame) => {
            if (turn !== watching) return;
            video.requestVideoFrameCallback(seen);
            const at = frame.captureTime ?? now;
            clip?.frames.push(at);
            reader?.picture(at, video, !busy && reading.state !== "working");
        };
        video.requestVideoFrameCallback?.(seen);
    }

    function readerTurned(next: ReaderState) {
        readerState = next;
        if (next === "broken" && (reading.state === "watching" || reading.state === "working")) reading = { state: "failed" };
    }

    function read(next: Reading) {
        if (reading.state === "watching" || reading.state === "working") reading = checked(next);
    }

    function follow(live: Live, next: Speed) {
        speed = next;
        if (reading.state === "watching" || reading.state === "working") reading = { ...reading, live };
    }

    export function started(at: number, scramble: string) {
        check = null;
        speed = null;
        if (!reader?.ready) return (reading = { state: "idle" });
        reading = { state: "watching" };
        reader.start(at, scramble);
        beginCheck(at);
    }

    function begin() {
        if (!stream) return;
        const mimeType = clipFormat((type) => MediaRecorder.isTypeSupported(type));
        try {
            const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 16_000_000 });
            const made: Clip = { recorder, parts: [], startedAt: performance.now(), frames: [] };
            recorder.onstart = () => (made.startedAt = performance.now());
            recorder.ondataavailable = (e) => made.parts.push(e.data);
            recorder.onerror = () => (trouble = "錄影失敗");
            recorder.start();
            clip = made;
        } catch {
            clip = null;
            trouble = "這個瀏覽器不能錄影";
        }
    }

    function discard(old: Clip) {
        old.recorder.ondataavailable = null;
        if (old.recorder.state !== "inactive") old.recorder.stop();
    }

    function cut(again = true) {
        clearTimeout(tail);
        const old = clip;
        if (!old?.done) return;
        const camera = { settings: withoutIds(stream?.getVideoTracks()[0]?.getSettings() ?? {}), abilities: abilities() };
        if (again) begin();
        else clip = null;
        old.recorder.onstop = () => offer(old, camera);
        if (old.recorder.state === "inactive") offer(old, camera);
        else old.recorder.stop();
    }

    function abilities() {
        const track = stream?.getVideoTracks()[0];
        return withoutIds(track?.getCapabilities?.() ?? {});
    }

    export function finished(solve: Solve, startAt: number, stopAt: number) {
        if (reading.state === "watching") {
            reading = { ...reading, state: "working" };
            if (check) Object.assign(check, { solve: $state.snapshot(solve), stopAt });
            reader?.stop(stopAt, solve.scramble);
        }
        if (!clip) return;
        files = [];
        clip.done = { solve: $state.snapshot(solve), startAt, stopAt };
        tail = setTimeout(() => cut(), TAIL_MS);
    }

    $effect(() => {
        if (busy) untrack(() => clip?.done && performance.now() > clip.done.stopAt && !stopping() && cut());
    });

    const stopping = () => clip?.done !== undefined && performance.now() - clip.done.stopAt < 100;

    function offer(old: Clip, camera: Record<string, unknown>) {
        if (!old.done || !old.parts.some((part) => part.size)) return;
        const made = check?.solve?.id === old.done.solve.id ? check : null;
        const type = old.recorder.mimeType.split(";")[0];
        const name = clipName(old.done.solve.createdAt);
        const video = `${name}.${type === "video/mp4" ? "mp4" : "webm"}`;
        const record = clipRecord(
            old.done.solve,
            { startedAt: old.startedAt, solveStartAt: old.done.startAt, solveStopAt: old.done.stopAt, frames: old.frames },
            video,
            { ...camera, type: old.recorder.mimeType },
        );
        files = [
            [video, new Blob(old.parts, { type })],
            [`${name}.json`, () => new Blob([JSON.stringify({ ...record, check: made?.result })], { type: "application/json" })],
        ];
        if (made?.result?.off) saveFiles();
    }

    function saveClip(e: MouseEvent) {
        (e.currentTarget as HTMLElement).blur();
        saveFiles();
    }

    async function saveFiles() {
        const all = files.map(([name, blob]): [string, Blob] => [name, blob instanceof Blob ? blob : blob()]);
        files = [];
        if (all.length) download(all[0][0].replace(/\.\w+$/, ".zip"), await zipped(all));
    }

    function changeCamera(e: Event) {
        const select = e.currentTarget as HTMLSelectElement;
        select.blur();
        keepCamera(select.value);
        open(select.value);
    }

    onMount(() => {
        lines = usualLines();
        angle = usualAngle();
        smartCube.prepare();
        const deaf = smartCube.listen({ onturn: cubeTurned, ongyro: cubeMoved });
        open();
        navigator.mediaDevices?.addEventListener("devicechange", listCameras);
        const idle = setInterval(() => {
            if (busy || !clip || clip.done || performance.now() - clip.startedAt < IDLE_CLIP_MS) return;
            discard(clip);
            begin();
        }, 1000);
        return () => {
            closed = true;
            deaf();
            clearInterval(idle);
            navigator.mediaDevices?.removeEventListener("devicechange", listCameras);
            watching++;
            reader?.close();
            close();
        };
    });
</script>

<aside class="camera" aria-label="鏡頭">
    <div class="view">
        <!-- svelte-ignore a11y_media_has_caption -->
        <video bind:this={view} bind:videoWidth={width} bind:videoHeight={height} autoplay muted playsinline></video>
        {#if edges && !busy}
            <div role="img" aria-label="{sidesOf(edges)}出鏡" class="edges" class:top={edges & 1} class:right={edges & 2} class:bottom={edges & 4} class:left={edges & 8}></div>
        {/if}
    </div>
    {#if trouble}
        <p class="trouble" role="alert">{trouble}<button type="button" class="text" onclick={() => open()}>再試一次</button></p>
    {/if}
    <div class="below" inert={busy}>
        {#if status}<p>{status}</p>{/if}
        {#if cameras.length > 1}
            <select aria-label="選鏡頭" value={chosen} onchange={changeCamera}>
                {#each cameras as camera (camera.deviceId)}<option value={camera.deviceId}>{camera.label}</option>{/each}
            </select>
        {/if}
        <div class="size">
            <select aria-label="選解析度" value={String(lines)} onchange={changeLines}>
                {#each LINES as n (n)}<option value={String(n)}>{n}p</option>{/each}
            </select>
            <select aria-label="選拍攝視角" value={angle} onchange={changeAngle}>
                {#each ANGLES as name (name)}<option value={name}>{name}</option>{/each}
            </select>
            {#if width}<span>{width} × {height}</span>{/if}
        </div>
        <button type="button" class="text" onclick={() => (checking = true)}>{smartCube.status === "connected" ? "智能方塊已連上" : "智能方塊"}</button>
        {#if files.length}<button type="button" class="text" onclick={saveClip}>儲存影片</button>{/if}
        <p class="version">{VERSION}</p>
        {#if speed}<p class="version">{speedText(speed)}</p>{/if}
    </div>
</aside>
{#if checking}<SolveChecks rows={checks} onclose={() => (checking = false)} />{/if}

<style>
    .camera {
        position: absolute;
        right: clamp(20px, 4vw, 48px);
        bottom: calc(clamp(28px, 5vh, 56px) + var(--stats-height) + 16px);
        z-index: 2;
        width: clamp(160px, 20vw, 280px);
        font-size: 0.8125rem;
        color: var(--muted);
    }
    @media (max-width: 600px) {
        .camera {
            right: auto;
            left: 20px;
            bottom: calc(max(12px, env(safe-area-inset-bottom)) + 52px);
        }
    }
    .view {
        position: relative;
        overflow: hidden;
        border-radius: 10px;
        transform: scaleX(-1);
    }
    .edges {
        position: absolute;
        inset: 0;
        border: 0 solid var(--danger);
    }
    .top {
        border-top-width: 6px;
    }
    .right {
        border-right-width: 6px;
    }
    .bottom {
        border-bottom-width: 6px;
    }
    .left {
        border-left-width: 6px;
    }
    video {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        background: var(--panel);
    }
    .below {
        display: grid;
        justify-items: start;
        margin-top: 8px;
        transition: opacity 0.2s;
    }
    .below[inert] {
        opacity: 0;
    }
    p {
        margin: 0;
        font-variant-numeric: tabular-nums;
    }
    .size {
        display: flex;
        align-items: center;
        gap: 8px;
        font-variant-numeric: tabular-nums;
    }
    .version {
        font-size: 0.75rem;
    }
    .trouble {
        color: var(--danger);
    }
    .text {
        min-height: 44px;
        color: var(--ink);
        text-decoration: underline;
        text-underline-offset: 4px;
    }
    .trouble .text {
        margin-left: 8px;
    }
    select {
        max-width: 100%;
        min-height: 44px;
        background: transparent;
        color: var(--ink);
    }
</style>
