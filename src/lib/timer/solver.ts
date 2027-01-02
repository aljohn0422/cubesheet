import type { FromEyes, ToEyes } from "./reader/eyes.worker";

const SIDE = 720;
const SHORTEST_GAP_MS = 20;
const TOO_MANY_WAITING = 90;

export interface Answer {
    found: boolean;
    sure: boolean;
    hold?: string;
    solution?: string[];
    same?: boolean | null;
}

export type ReaderState = "warming" | "ready" | "slow" | "broken";
export type Reading = { state: "idle" | "watching" | "working" | "failed" } | { state: "done"; answer: Answer };
type Said = { type: "answer" | "failed"; solve: number | null } & Partial<Answer>;

export function heard(said: Said, solve: number): Reading | null {
    if (said.solve !== solve) return null;
    return said.type === "answer" && said.found ? { state: "done", answer: said as Answer } : { state: "failed" };
}

export function solutionText(answer: Answer): string {
    return [answer.hold, ...(answer.solution ?? [])].filter(Boolean).join(" ");
}

export function verdict(answer: Answer): string {
    if (answer.same === false) return "和這次的打亂對不上，解法可能有錯";
    return answer.sure ? "" : "不太確定，解法可能有錯";
}

export function readSize(width: number, height: number): [number, number] {
    const scale = Math.min(1, SIDE / Math.min(width, height));
    return [Math.round(width * scale), Math.round(height * scale)];
}

export class SolveReader {
    #eyes = new Worker(new URL("./reader/eyes.worker.ts", import.meta.url), { type: "module" });
    #think = new Worker(new URL("./reader/think.worker.ts", import.meta.url), { type: "module" });
    #solve = 0;
    #last = -Infinity;
    #ready = false;
    #waiting = 0;

    constructor(
        private readonly onstate: (state: ReaderState) => void,
        private readonly onreading: (reading: Reading) => void,
    ) {
        const { port1, port2 } = new MessageChannel();
        this.#think.postMessage("connect", [port1]);
        this.#tell({ type: "connect", think: port2 }, [port2]);
        this.#eyes.onmessage = ({ data }: MessageEvent<FromEyes>) => {
            if (data.type === "ready") {
                this.#ready = true;
                this.onstate(data.onGpu ? "ready" : "slow");
            } else if (data.type === "waiting") this.#waiting = data.pictures;
            else this.#broke(data.why);
        };
        this.#think.onmessage = ({ data }: MessageEvent<Said>) => {
            if (data.type === "failed") console.error(data);
            const reading = heard(data, this.#solve);
            if (reading) this.onreading(reading);
        };
        this.#eyes.onerror = this.#think.onerror = (event) => this.#broke(event.message);
    }

    #broke(why: string) {
        console.error(why);
        this.#ready = false;
        this.onstate("broken");
    }

    #tell(message: ToEyes, moved: Transferable[] = []) {
        this.#eyes.postMessage(message, moved);
    }

    get ready() {
        return this.#ready;
    }

    get behind() {
        return this.#waiting > TOO_MANY_WAITING;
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
        this.#eyes.terminate();
        this.#think.terminate();
    }
}
