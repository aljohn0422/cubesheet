<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { clipFormat, clipName, clipRecord, IDLE_CLIP_MS, TAIL_MS, withoutIds } from "$lib/timer/recording";
    import type { Solve } from "$lib/timer/schema";
    import { SolverLink, type Reading } from "$lib/timer/solver";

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

    type Folder = FileSystemDirectoryHandle;
    type PickFolder = (options: { id: string; mode: "readwrite" }) => Promise<Folder>;

    let { busy, reading = $bindable() }: Props = $props();

    const SENT_HEIGHT = 720;
    const LINK_TEXT = { away: "還沒連到 Mac 上的辨識程式", warming: "辨識程式準備中", ready: "辨識程式已連上" };

    let view = $state<HTMLVideoElement>();
    let stream: MediaStream | null = null;
    let clip: Clip | null = null;
    let tail: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let link: SolverLink | null = null;
    let linked = $state<keyof typeof LINK_TEXT>("away");
    let slow = $state(false);

    let trouble = $state("");
    let saveTrouble = $state("");
    let size = $state("");
    let saved = $state(0);
    let cameras = $state.raw<MediaDeviceInfo[]>([]);
    let chosen = $state("");
    let folder = $state.raw<Folder | null>(null);
    const canPick = typeof window !== "undefined" && "showDirectoryPicker" in window;

    async function open(deviceId?: string) {
        close();
        trouble = "";
        try {
            const asked = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: {
                    ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: "user" }),
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                    frameRate: { ideal: 60 },
                },
            });
            if (closed) return asked.getTracks().forEach((track) => track.stop());
            stream = asked;
        } catch (error) {
            trouble = error instanceof DOMException && error.name === "NotAllowedError" ? "沒有鏡頭的使用權限" : "鏡頭打不開";
            return;
        }
        const track = stream.getVideoTracks()[0];
        const { width, height, frameRate, deviceId: id } = track.getSettings();
        size = `${width}×${height}，${Math.round(frameRate ?? 0)} fps`;
        chosen = id ?? "";
        track.addEventListener("ended", () => {
            if (stream?.getVideoTracks()[0] === track) trouble = "鏡頭中斷了";
        });
        cameras = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
        if (view) {
            view.srcObject = stream;
            watch(view);
        }
        begin();
    }

    function close() {
        clearTimeout(tail);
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
            const at = frame.captureTime ?? now;
            clip?.frames.push(at);
            send(video, at);
            video.requestVideoFrameCallback(seen);
        };
        video.requestVideoFrameCallback?.(seen);
    }

    const sheets: HTMLCanvasElement[] = [];
    let encoding = 0;

    function send(video: HTMLVideoElement, at: number) {
        if (!link?.open || linked !== "ready") return;
        slow = link.behind || encoding > 12;
        if (slow) return;
        const scale = Math.min(1, SENT_HEIGHT / Math.min(video.videoWidth, video.videoHeight));
        const sheet = sheets.pop() ?? document.createElement("canvas");
        const [width, height] = [Math.round(video.videoWidth * scale), Math.round(video.videoHeight * scale)];
        if (sheet.width !== width || sheet.height !== height) Object.assign(sheet, { width, height });
        sheet.getContext("2d", { alpha: false })?.drawImage(video, 0, 0, width, height);
        encoding++;
        link.picture(
            at,
            new Promise((done) =>
                sheet.toBlob(
                    (blob) => {
                        encoding--;
                        sheets.push(sheet);
                        done(blob);
                    },
                    "image/jpeg",
                    0.9,
                ),
            ),
        );
    }

    function read(next: Reading) {
        if (next.state === "away" || next.state === "warming" || next.state === "ready") {
            linked = next.state;
            if (next.state === "away" && (reading.state === "watching" || reading.state === "working")) reading = { state: "failed" };
        } else if (reading.state === "watching" || reading.state === "working") reading = next;
    }

    export function started(at: number) {
        if (linked !== "ready") return (reading = { state: "ready" });
        reading = { state: "watching" };
        link?.start(at);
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
        old.recorder.onstop = () => save(old, camera);
        if (old.recorder.state === "inactive") save(old, camera);
        else old.recorder.stop();
    }

    function abilities() {
        const track = stream?.getVideoTracks()[0];
        return withoutIds(track?.getCapabilities?.() ?? {});
    }

    export function finished(solve: Solve, startAt: number, stopAt: number) {
        if (reading.state === "watching") {
            reading = { state: "working" };
            link?.stop(stopAt, solve.scramble);
        }
        if (!clip) return;
        clip.done = { solve: $state.snapshot(solve), startAt, stopAt };
        tail = setTimeout(() => cut(), TAIL_MS);
    }

    $effect(() => {
        if (busy) untrack(() => clip?.done && performance.now() > clip.done.stopAt && !stopping() && cut());
    });

    const stopping = () => clip?.done !== undefined && performance.now() - clip.done.stopAt < 100;

    async function save(old: Clip, camera: Record<string, unknown>) {
        if (!old.done) return;
        const type = old.recorder.mimeType.split(";")[0];
        const name = clipName(old.done.solve.createdAt);
        const video = `${name}.${type === "video/mp4" ? "mp4" : "webm"}`;
        const record = clipRecord(
            old.done.solve,
            { startedAt: old.startedAt, solveStartAt: old.done.startAt, solveStopAt: old.done.stopAt, frames: old.frames },
            video,
            { ...camera, type: old.recorder.mimeType },
        );
        const files: [string, Blob][] = [
            [video, new Blob(old.parts, { type })],
            [`${name}.json`, new Blob([JSON.stringify(record)], { type: "application/json" })],
        ];
        for (const [file, blob] of files) await keep(file, blob);
        saved++;
    }

    async function keep(name: string, blob: Blob) {
        if (folder) {
            try {
                const file = await (await folder.getFileHandle(name, { create: true })).createWritable();
                await file.write(blob);
                await file.close();
                saveTrouble = "";
                return;
            } catch {
                saveTrouble = "寫不進資料夾，改存到「下載」";
            }
        }
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }

    async function pickFolder(e: MouseEvent) {
        (e.currentTarget as HTMLElement).blur();
        try {
            folder = await (window as unknown as { showDirectoryPicker: PickFolder }).showDirectoryPicker({ id: "solve-clips", mode: "readwrite" });
            saveTrouble = "";
        } catch {
            return;
        }
    }

    function changeCamera(e: Event) {
        const select = e.currentTarget as HTMLSelectElement;
        select.blur();
        open(select.value);
    }

    onMount(() => {
        open();
        link = new SolverLink(read);
        const idle = setInterval(() => {
            if (busy || !clip || clip.done || performance.now() - clip.startedAt < IDLE_CLIP_MS) return;
            discard(clip);
            begin();
        }, 1000);
        return () => {
            closed = true;
            clearInterval(idle);
            watching++;
            link?.close();
            close();
        };
    });
</script>

<aside class="camera" aria-label="鏡頭">
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={view} autoplay muted playsinline></video>
    {#if trouble}
        <p class="trouble" role="alert">{trouble}<button type="button" class="text" onclick={() => open()}>再試一次</button></p>
    {/if}
    <div class="below" inert={busy}>
        <p>{size ? `${size}，已錄 ${saved} 把` : "等待鏡頭"}</p>
        <p>{slow ? "電腦忙不過來，少看了幾張畫面" : LINK_TEXT[linked]}</p>
        {#if cameras.length > 1}
            <select aria-label="選鏡頭" value={chosen} onchange={changeCamera}>
                {#each cameras as camera (camera.deviceId)}<option value={camera.deviceId}>{camera.label}</option>{/each}
            </select>
        {/if}
        {#if canPick}
            <button type="button" class="text" onclick={pickFolder}>{folder ? `存到 ${folder.name}` : "選存檔資料夾"}</button>
        {/if}
        {#if saveTrouble}<p class="trouble" role="alert">{saveTrouble}</p>{/if}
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
