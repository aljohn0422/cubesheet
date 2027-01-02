import type { Thought } from "./eyes";
import { loadProgram, type Program } from "./program";

export interface Live {
    started: boolean;
    followed: boolean;
    words: string[];
}

export interface Pace {
    fps: number;
    eyes: number;
    think: number;
}

export type SaidLive = Live & { type: "live"; startsAt: number; at: number; pace: Pace };

const loaded = loadProgram();
let order: Promise<unknown> = loaded;

let solving: { startsAt: number; fps: number; said: string; read: [pictures: number, ms: number]; thought: [pictures: number, ms: number] } | null = null;

const each = ([pictures, ms]: [number, number]) => (pictures ? ms / pictures : 0);

function add(to: [number, number], pictures: number, ms: number) {
    to[0] += pictures;
    to[1] += ms;
}

function look(program: Program, { number, at, values }: Extract<Thought, { type: "stickers" }>) {
    const began = performance.now();
    program.write(values);
    program.stickers(number, at, values.length / 9);
    if (!solving) return;
    const said = program.soFar();
    add(solving.thought, 1, performance.now() - began);
    if (said === solving.said) return;
    solving.said = said;
    const pace: Pace = { fps: solving.fps, eyes: each(solving.read), think: each(solving.thought) };
    self.postMessage({ ...JSON.parse(said), startsAt: solving.startsAt, at, pace } satisfies SaidLive);
}

function think(program: Program, thought: Thought) {
    if (thought.type === "begin") {
        program.given(thought.scramble);
        program.begin(thought.solve ? 1 : 0, thought.width, thought.height, thought.fps, thought.startsAt);
        solving = thought.solve ? { startsAt: thought.startsAt, fps: thought.fps, said: "", read: [0, 0], thought: [0, 0] } : null;
    } else if (thought.type === "stickers") look(program, thought);
    else if (thought.type === "read") {
        if (solving) add(solving.read, thought.pictures, thought.ms);
    } else if (thought.type === "cancel") {
        solving = null;
        program.cancel();
    } else self.postMessage({ ...JSON.parse(program.ask(thought.scramble)), solve: thought.solve });
}

self.onmessage = ({ ports: [eyes] }: MessageEvent) => {
    eyes.onmessage = ({ data }: MessageEvent<Thought>) => {
        order = order
            .then(async () => think(await loaded, data))
            .catch((error) => self.postMessage({ type: "failed", why: String(error), solve: "solve" in data ? data.solve : null }));
    };
};
