import type { FromEyes } from "./reader/eyes.worker";
import type { ToKeep } from "./reader/keep.worker";

export const VERSION = "0.10 · v1a";
const SIDE = 720;
const SHORTEST_GAP_MS = 20;

export interface Answer {
    found: boolean;
    sure: boolean;
    hold?: string;
    solution?: string[];
    times?: number[];
    stages?: [string, number][];
    same?: boolean | null;
}

export type ReaderState = "warming" | "ready" | "slow" | "broken";
export type Reading = { state: "idle" | "watching" | "working" | "failed" } | { state: "done"; answer: Answer };
type Said = { type: "answer" | "failed"; solve: number | null } & Partial<Answer>;

export function heard(said: Said, solve: number): Reading | null {
    if (said.solve !== solve) return null;
    return said.type === "answer" && said.found ? { state: "done", answer: said as Answer } : { state: "failed" };
}

export interface Stage {
    name: string;
    turns: string[];
    seconds: number;
}

export function stagesOf({ solution = [], times = [], stages = [] }: Answer, timeMs: number): Stage[] {
    const total = timeMs / 1000;
    const until = stages.map(([, end], i) => (i === stages.length - 1 ? total : Math.min(times[end - 1] ?? total, total)));
    return stages.map(([name, end], i) => ({
        name,
        turns: solution.slice(stages[i - 1]?.[1] ?? 0, end),
        seconds: until[i] - (until[i - 1] ?? 0),
    }));
}

export function solutionText({ hold, solution = [], stages = [] }: Answer): string {
    if (!stages.length) return [hold, ...solution].filter(Boolean).join(" ");
    const lines = stages.map(([name, end], i) => `${solution.slice(stages[i - 1]?.[1] ?? 0, end).join(" ")} // ${name}`);
    return [hold && `${hold} // inspection`, ...lines].filter(Boolean).join("\n");
}

export function verdict(answer: Answer): string {
    if (answer.same === false) return "和打亂對不上";
    return answer.sure || answer.same ? "" : "解法可能有錯";
}

export function readSize(width: number, height: number): [number, number] {
    const scale = Math.min(1, SIDE / Math.min(width, height));
    return [Math.round(width * scale), Math.round(height * scale)];
}

export class SolveReader {
    #keep = new Worker(new URL("./reader/keep.worker.ts", import.meta.url), { type: "module" });
    #eyes = new Worker(new URL("./reader/eyes.worker.ts", import.meta.url), { type: "module" });
    #think = new Worker(new URL("./reader/think.worker.ts", import.meta.url), { type: "module" });
    #solve = 0;
    #last = -Infinity;
    #ready = false;

    constructor(
        private readonly onstate: (state: ReaderState) => void,
        private readonly onreading: (reading: Reading) => void,
    ) {
        const kept = new MessageChannel();
        const thoughts = new MessageChannel();
        this.#think.postMessage("connect", [thoughts.port1]);
        this.#tell({ type: "connect" }, [kept.port1]);
        this.#eyes.postMessage("connect", [kept.port2, thoughts.port2]);
        this.#eyes.onmessage = ({ data }: MessageEvent<FromEyes>) => {
            if (data.type === "ready") {
                this.#ready = true;
                this.onstate(data.onGpu ? "ready" : "slow");
            } else this.#broke(data.why);
        };
        this.#think.onmessage = ({ data }: MessageEvent<Said>) => {
            if (data.type === "failed") console.error(data);
            const reading = heard(data, this.#solve);
            if (reading) this.onreading(reading);
        };
        this.#keep.onerror = this.#eyes.onerror = this.#think.onerror = (event) => this.#broke(event.message);
    }

    #broke(why: string) {
        console.error(why);
        this.#ready = false;
        this.onstate("broken");
    }

    #tell(message: ToKeep, moved: Transferable[] = []) {
        this.#keep.postMessage(message, moved);
    }

    get ready() {
        return this.#ready;
    }

    start(at: number) {
        this.#solve++;
        this.#tell({ type: "start", at });
    }

    stop(at: number, scramble: string) {
        this.#tell({ type: "stop", at, scramble, solve: this.#solve });
    }

    cancel() {
        this.#solve++;
        this.#tell({ type: "cancel" });
    }

    picture(at: number, video: HTMLVideoElement) {
        if (!this.#ready || at - this.#last < SHORTEST_GAP_MS) return;
        this.#last = at;
        const [width, height] = readSize(video.videoWidth, video.videoHeight);
        const frame = new VideoFrame(video, { timestamp: Math.round(at * 1000) });
        this.#tell({ type: "picture", at, frame, width, height }, [frame]);
    }

    close() {
        this.#keep.terminate();
        this.#eyes.terminate();
        this.#think.terminate();
    }
}
