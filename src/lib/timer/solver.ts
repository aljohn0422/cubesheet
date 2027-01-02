import { parseMove, signedQuarters } from "$lib/cube/moves";
import type { FromEyes } from "./reader/eyes.worker";
import type { ToKeep } from "./reader/keep.worker";

export const VERSION = "0.21 · v1a";
const SIDE = 720;
const SHORTEST_GAP_MS = 20;
const RESTING_GAP_MS = 150;

export interface Answer {
    found: boolean;
    sure: boolean;
    hold?: string;
    solution?: string[];
    times?: number[];
    stages?: [string, number][];
    scramble?: string;
    same?: boolean | null;
    off?: number;
    seen?: Seen[];
}

export type Seen = [at: number, top: number, right: number, bottom: number, left: number, hidden: number];

export type ReaderState = "warming" | "ready" | "slow" | "broken";
export type Reading = { state: "idle" | "watching" | "working" | "failed" } | { state: "done"; answer: Answer };
type Said = {
    type: "answer" | "failed";
    solve: number | null;
} & Partial<Answer>;

export function heard(said: Said, solve: number): Reading | null {
    if (said.solve !== solve) return null;
    return said.type === "answer" && said.found ? { state: "done", answer: said as Answer } : { state: "failed" };
}

export interface Stage {
    name: string;
    turns: string[];
    count: number;
    seconds: number;
}

const OUT = 0.1;
const SEEN_S = 0.1;
const JOINED_S = 0.3;

export interface Outside {
    spans: [from: number, to: number][];
    seconds: number;
    edges: number;
}

export function outsideOf(seen: Seen[] = [], timeMs: number): Outside {
    const during = seen.filter(([at, ...parts]) => at >= 0 && at < timeMs / 1000 && parts.slice(0, 4).reduce((sum, part) => sum + part, 0) >= OUT);
    const spans: Outside["spans"] = [];
    for (const [at] of during) {
        const last = spans.at(-1);
        const to = Math.min(at + SEEN_S, timeMs / 1000);
        if (last && at - last[1] < JOINED_S) last[1] = to;
        else spans.push([at, to]);
    }
    const edges = [1, 2, 3, 4].reduce((sum, side) => sum + (during.some((one) => one[side] >= OUT) ? 1 << (side - 1) : 0), 0);
    return { spans, seconds: during.length * SEEN_S, edges };
}

const SIDES = ["上方", "左側", "下方", "右側"];

export const sidesOf = (edges: number) => SIDES.filter((_, side) => edges & (1 << side)).join("、");

const ROTATION = /^[xyz]/;

export const isTurn = (word: string) => !ROTATION.test(word);

export function turnsOnly({ solution = [], times = [] }: Answer): {
    turns: string[];
    times: number[];
} {
    const kept = solution.flatMap((word, i) => (isTurn(word) ? [i] : []));
    return {
        turns: kept.map((i) => solution[i]),
        times: kept.map((i) => times[i]),
    };
}

export function stagesOf({ solution = [], times = [], stages = [] }: Answer, timeMs: number): Stage[] {
    const total = timeMs / 1000;
    const until = stages.map(([, end], i) => (i === stages.length - 1 ? total : Math.min(times[end - 1] ?? total, total)));
    return stages.map(([name, end], i) => {
        const turns = solution.slice(stages[i - 1]?.[1] ?? 0, end);
        return {
            name,
            turns,
            count: turns.filter(isTurn).length,
            seconds: until[i] - (until[i - 1] ?? 0),
        };
    });
}

export function startOf({ scramble = "", same }: Answer, given: string): string {
    return same === false ? shortened(scramble) : given;
}

function shortened(scramble: string): string {
    const turns: { face: string; quarters: number }[] = [];
    for (const word of scramble.split(" ").filter(Boolean)) {
        const { face, quarters } = parseMove(word);
        const last = turns.at(-1);
        if (last?.face !== face) turns.push({ face, quarters });
        else if (signedQuarters(last.quarters + quarters)) last.quarters = signedQuarters(last.quarters + quarters);
        else turns.pop();
    }
    return turns.map(({ face, quarters }) => face + (quarters === 2 ? "2" : quarters < 0 ? "'" : "")).join(" ");
}

export function solutionText({ hold, solution = [], stages = [] }: Answer, scramble = ""): string {
    if (!stages.length) return [scramble, [hold, ...solution].filter(Boolean).join(" ")].filter(Boolean).join("\n");
    const lines = stages.map(([name, end], i) => `${solution.slice(stages[i - 1]?.[1] ?? 0, end).join(" ")} // ${name}`);
    return [scramble, hold && `${hold} // inspection`, ...lines].filter(Boolean).join("\n");
}

export function verdict(answer: Answer): string {
    if (answer.off !== undefined) return answer.off ? `和智能方塊差 ${answer.off} 步` : "";
    if (answer.same === false) return "和打亂對不上";
    return answer.sure || answer.same ? "" : "解法可能有錯";
}

export function readSize(width: number, height: number): [number, number] {
    const scale = Math.min(1, SIDE / Math.min(width, height));
    return [Math.round(width * scale), Math.round(height * scale)];
}

export class SolveReader {
    #keep = new Worker(new URL("./reader/keep.worker.ts", import.meta.url), {
        type: "module",
    });
    #eyes = new Worker(new URL("./reader/eyes.worker.ts", import.meta.url), {
        type: "module",
    });
    #think = new Worker(new URL("./reader/think.worker.ts", import.meta.url), {
        type: "module",
    });
    #solve = 0;
    #last = -Infinity;
    #ready = false;

    constructor(
        private readonly onstate: (state: ReaderState) => void,
        private readonly onreading: (reading: Reading) => void,
        private readonly onedges: (edges: number) => void,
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
            } else if (data.type === "edges") this.onedges(data.edges);
            else this.#broke(data.why);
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

    picture(at: number, video: HTMLVideoElement, resting: boolean) {
        if (!this.#ready || at - this.#last < (resting ? RESTING_GAP_MS : SHORTEST_GAP_MS)) return;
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
