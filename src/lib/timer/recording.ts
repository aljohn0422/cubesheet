import type { Solve } from "./schema";

export const TAIL_MS = 1500;
export const IDLE_CLIP_MS = 30_000;

const FORMATS = ["video/mp4;codecs=avc1.640033", "video/mp4;codecs=avc1.64002a", "video/mp4", "video/webm;codecs=vp9", "video/webm"];

export function clipFormat(supported: (type: string) => boolean): string | undefined {
    return FORMATS.find(supported);
}

export interface ClipTimes {
    startedAt: number;
    solveStartAt: number;
    solveStopAt: number;
    frames: number[];
}

const seconds = (ms: number) => Math.round(ms) / 1000;

export function clipRecord(solve: Solve, times: ClipTimes, video: string, camera: Record<string, unknown>) {
    return {
        format: 1,
        video,
        solve: { id: solve.id, event: solve.event, scramble: solve.scramble, timeMs: solve.timeMs, penalty: solve.penalty, createdAt: solve.createdAt },
        start: seconds(times.solveStartAt - times.startedAt),
        stop: seconds(times.solveStopAt - times.startedAt),
        fps: framesPerSecond(times.frames),
        frames: times.frames.map((at) => seconds(at - times.startedAt)),
        camera,
    };
}

export function framesPerSecond(frames: number[]): number | null {
    if (frames.length < 2) return null;
    const gaps = frames.slice(1).map((at, i) => at - frames[i]).sort((a, b) => a - b);
    const middle = gaps[gaps.length >> 1];
    return middle > 0 ? Math.round(10_000 / middle) / 10 : null;
}

export function clipName(createdAt: number): string {
    const d = new Date(createdAt);
    const two = (n: number) => String(n).padStart(2, "0");
    return `solve-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
}

export function withoutIds(settings: object): Record<string, unknown> {
    return Object.fromEntries(Object.entries(settings).filter(([key]) => key !== "deviceId" && key !== "groupId"));
}
