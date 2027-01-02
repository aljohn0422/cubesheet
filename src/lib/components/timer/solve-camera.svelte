<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { clipFormat, clipName, clipRecord, IDLE_CLIP_MS, TAIL_MS, withoutIds } from "$lib/timer/recording";
    import type { Solve } from "$lib/timer/schema";
    import { SolveReader, VERSION, type ReaderState, type Reading } from "$lib/timer/solver";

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
    let files = $state.raw<[string, Blob][]>([]);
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
        reader = new SolveReader(readerTurned, read);
    }

    async function listCameras() {
        cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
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
            reader?.picture(at, video);
        };
        video.requestVideoFrameCallback?.(seen);
    }

    function readerTurned(next: ReaderState) {
        readerState = next;
        if (next === "broken" && (reading.state === "watching" || reading.state === "working")) reading = { state: "failed" };
    }

    function read(next: Reading) {
        if (reading.state === "watching" || reading.state === "working") reading = next;
    }

    export function started(at: number) {
        if (!reader?.ready) return (reading = { state: "idle" });
        reading = { state: "watching" };
        reader.start(at);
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
            reading = { state: "working" };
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
            [`${name}.json`, new Blob([JSON.stringify(record)], { type: "application/json" })],
        ];
    }

    function saveClip(e: MouseEvent) {
        (e.currentTarget as HTMLElement).blur();
        for (const [name, blob] of files) download(name, blob);
        files = [];
    }

    function download(name: string, blob: Blob) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }

    function changeCamera(e: Event) {
        const select = e.currentTarget as HTMLSelectElement;
        select.blur();
        keepCamera(select.value);
        open(select.value);
    }

    onMount(() => {
        lines = usualLines();
        open();
        navigator.mediaDevices?.addEventListener("devicechange", listCameras);
        const idle = setInterval(() => {
            if (busy || !clip || clip.done || performance.now() - clip.startedAt < IDLE_CLIP_MS) return;
            discard(clip);
            begin();
        }, 1000);
        return () => {
            closed = true;
            clearInterval(idle);
            navigator.mediaDevices?.removeEventListener("devicechange", listCameras);
            watching++;
            reader?.close();
            close();
        };
    });
</script>

<aside class="camera" aria-label="鏡頭">
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={view} bind:videoWidth={width} bind:videoHeight={height} autoplay muted playsinline></video>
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
            {#if width}<span>{width} × {height}</span>{/if}
        </div>
        {#if files.length}<button type="button" class="text" onclick={saveClip}>儲存影片</button>{/if}
        <p class="version">{VERSION}</p>
    </div>
</aside>

<style>
    .camera {
        position: absolute;
        right: clamp(20px, 4vw, 48px);
        bottom: clamp(28px, 5vh, 56px);
        z-index: 2;
        width: clamp(160px, 20vw, 280px);
        font-size: 0.8125rem;
        color: var(--muted);
    }
    video {
        display: block;
        width: 100%;
        aspect-ratio: 16 / 9;
        object-fit: cover;
        border-radius: 10px;
        background: var(--panel);
        transform: scaleX(-1);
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
