import type { Networks } from "./networks";
import type { Program } from "./program";

export const BEFORE = 0.8;
const AFTER = 0.35;
const BATCH = 8;
const RESTING_BATCH = 3;
const LOOK_FPS = 15;
const MAX_FPS = 30;
const KEPT = BEFORE + 0.4;
const RECENT_GAPS = 10;

export interface Picture {
    at: number;
    width: number;
    height: number;
    pixels: Uint8ClampedArray;
}

export type Thought =
    | {
          type: "begin";
          solve: boolean;
          width: number;
          height: number;
          fps: number;
          startsAt: number;
          scramble: string;
      }
    | {
          type: "stickers";
          number: number;
          at: number;
          values: Float32Array<ArrayBuffer>;
      }
    | { type: "read"; pictures: number; ms: number }
    | { type: "cancel" }
    | { type: "answer"; scramble: string; solve: number };

export class Clock {
    #number = 0;
    #last = -Infinity;

    constructor(
        private readonly startsAt: number,
        private readonly fps: number,
    ) {}

    number(at: number): number | null {
        let number = Math.round((at - this.startsAt) * this.fps) + 1;
        if (number <= this.#number) {
            if (number < this.#number || at - this.#last < 0.6 / this.fps) return null;
            number++;
        }
        this.#number = number;
        this.#last = at;
        return number;
    }
}

export function usualFps(times: number[]): number {
    const last = times.slice(-RECENT_GAPS - 1);
    const gaps = last.slice(1).map((t, i) => t - last[i]);
    if (gaps.length < 5) return MAX_FPS;
    const middle = gaps.sort((a, b) => a - b)[gaps.length >> 1];
    return Math.min(MAX_FPS, Math.max(5, Math.round(1 / Math.max(middle, 1e-3))));
}

export class Eyes {
    #recent: Picture[] = [];
    #times: number[] = [];
    #solving = false;
    #startsAt: number | null = null;
    #scramble = "";
    #clock: Clock | null = null;
    #held: { number: number; at: number }[] = [];
    #stop: { at: number; scramble: string; solve: number } | null = null;

    constructor(
        private readonly program: Program,
        private readonly networks: Networks,
        private readonly tell: (thought: Thought) => void,
        private readonly reached: (edges: number) => void = () => {},
    ) {}

    get stopping() {
        return this.#stop !== null;
    }

    async see(picture: Picture) {
        this.#times.push(picture.at);
        if (this.#times.length > 60) this.#times.shift();
        if (!this.#solving) {
            this.#recent.push(picture);
            while (this.#recent[0].at < picture.at - KEPT) this.#recent.shift();
        } else if (this.#stop && picture.at > this.#stop.at + AFTER) return this.finish();
        await this.#take(picture);
    }

    async start(at: number, scramble = "") {
        if (this.#solving) this.cancel();
        await this.#flush();
        this.#begin(true, at - BEFORE);
        this.#scramble = scramble;
        const recent = this.#recent;
        this.#recent = [];
        for (const picture of recent) if (picture.at >= at - BEFORE) await this.#take(picture);
    }

    stop(at: number, scramble: string, solve: number) {
        if (this.#solving) this.#stop = { at, scramble, solve };
    }

    cancel() {
        this.tell({ type: "cancel" });
        this.#rest();
    }

    async finish() {
        if (!this.#stop) return;
        const { scramble, solve } = this.#stop;
        await this.#flush();
        this.tell({ type: "answer", scramble, solve });
        this.#rest();
    }

    #rest() {
        this.#recent = [];
        this.#times = [];
        this.#stop = null;
        this.#begin(false, null);
    }

    #begin(solving: boolean, startsAt: number | null) {
        this.#solving = solving;
        this.#startsAt = startsAt;
        this.#clock = null;
        this.#held = [];
    }

    async #take({ at, width, height, pixels }: Picture) {
        const first = !this.#clock;
        if (!this.#clock) {
            const fps = this.#solving ? usualFps(this.#times) : LOOK_FPS;
            const startsAt = this.#startsAt ?? at;
            this.#clock = new Clock(startsAt, fps);
            this.program.open_eyes(width, height, fps);
            this.tell({
                type: "begin",
                solve: this.#solving,
                width,
                height,
                fps,
                startsAt,
                scramble: this.#scramble,
            });
        }
        const number = this.#clock.number(at);
        if (number === null) return;
        const to = this.program.picture(width, height);
        new Uint8ClampedArray(this.program.memory.buffer, to, pixels.length).set(pixels);
        this.program.taken();
        if (first) this.program.again();
        this.#held.push({ number, at });
        const batch = this.#solving ? BATCH : RESTING_BATCH;
        if (this.#held.length > batch) await this.#read(batch);
    }

    async #flush() {
        if (!this.#held.length) return;
        this.program.again();
        await this.#read(this.#held.length);
    }

    async #read(count: number) {
        const { program, networks } = this;
        const held = this.#held.splice(0, count);
        const began = performance.now();
        if (program.begin_batch(count, this.#solving ? 0 : 1)) {
            program.floats(9 * 384 * 384);
            while (program.outline_input()) {
                program.write(await networks.outline(program.read(3 * 256 * 256)));
                program.outline_output();
            }
            program.follow_path();
            if (!this.#solving) this.reached(program.edges());
            let running: Promise<void> = Promise.resolve();
            for (let i = 0; i < count; i++) {
                if (!program.sticker_input(i)) continue;
                const maps = networks.stickers(program.read(9 * 384 * 384));
                const before = running;
                running = (async () => {
                    await before;
                    program.write(await maps);
                    const found = program.sticker_output(i);
                    this.tell({
                        type: "stickers",
                        ...held[i],
                        values: program.read(9 * found),
                    });
                })();
                await before;
            }
            await running;
        }
        program.end_batch();
        if (this.#solving) this.tell({ type: "read", pictures: count, ms: performance.now() - began });
    }
}
