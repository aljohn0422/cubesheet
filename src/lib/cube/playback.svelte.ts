import type { Part } from "./alg-steps";
import { orbitBy, type Pose } from "./cube-renderer";
import { WHOLE } from "./cube-motion";
import { algParts, HOME, turnPieces, turningShape } from "./cube-state";
import { degrees, smoothstep, type Quat } from "./orientation";

const QUARTER_MS = 1000;
const HALF_MS = 1500;
const LONGEST_FRAME_MS = 100;
const LONGEST_TURN_S = 0.2;
const SHORTEST_TURN_S = 0.03;
const FLOW = 0.6;
const DRAG = 0.01;
const LOWEST = degrees(-125);
const HIGHEST = degrees(45);

function eased(share: number, startSpeed: number, endSpeed: number): number {
    const left = 1 - share;
    return smoothstep(share) + startSpeed * share * left * left - endSpeed * share * share * left;
}

export interface Pace {
    times: number[];
    total: number;
}

type Span = [from: number, to: number];

function spans({ times, total }: Pace): Span[] {
    const ends = [...times];
    for (let i = ends.length - 1; i >= 0; i--) ends[i] = Math.max(0, Math.min(ends[i], (ends[i + 1] ?? total + SHORTEST_TURN_S) - SHORTEST_TURN_S));
    return ends.map((end, i) => [Math.max(ends[i - 1] ?? 0, end - LONGEST_TURN_S), end]);
}

export class Playback {
    speed = $state(1);
    #at = $state(0);
    #goal = $state(0);
    #playing = $state(false);
    #parts: Part[] = $state.raw([]);
    #states: Quat[][] = [HOME];
    #speeds: [start: number, end: number] = [0, 0];
    #latitude = $state(0);
    #longitude = $state(0);
    #spans: Span[] = $state.raw([]);
    #total = $state(0);
    #clock = $state(0);
    #arrival = 0;
    #lastFrame = 0;

    get playing() {
        return this.#playing;
    }

    get atStart() {
        return this.#at === 0;
    }

    get atEnd() {
        return this.#at === this.#parts.length;
    }

    get move() {
        return Math.floor(this.#at);
    }

    get total() {
        return this.#total;
    }

    get time() {
        if (this.#placeAt(this.#clock) === this.#at) return this.#clock;
        const [from, to] = this.#spans[this.move] ?? [this.#total, this.#total];
        return from + (to - from) * (this.#at % 1);
    }

    #placeAt(time: number): number {
        const next = this.#spans.findIndex(([, to]) => time < to);
        if (next < 0) return this.#spans.length;
        const [from, to] = this.#spans[next];
        return next + Math.max(0, time - from) / (to - from);
    }

    get pose(): Pose {
        const orbit = orbitBy(this.#latitude, this.#longitude);
        const share = eased(this.#at % 1, ...this.#speeds);
        const rotations = this.#states[this.move];
        const part = this.#parts[this.move] ?? this.#parts.at(-1);
        if (!part) return { rotations, shape: WHOLE, orbit };
        return { rotations: share ? turnPieces(rotations, part, share) : rotations, shape: turningShape(part, share), orbit };
    }

    load(setup: string, alg: string, pace?: Pace) {
        const parts = algParts(alg);
        this.#parts = parts;
        const paced = pace?.times.length === parts.length ? pace : null;
        this.#spans = paced ? spans(paced) : [];
        this.#total = paced?.total ?? 0;
        this.#states = [algParts(setup).reduce((state, part) => turnPieces(state, part), HOME)];
        for (const part of parts) this.#states.push(turnPieces(this.#states.at(-1)!, part));
        this.reset();
    }

    tick(now: number) {
        const passed = Math.min(LONGEST_FRAME_MS, now - this.#lastFrame) * this.speed;
        this.#lastFrame = now;
        if (this.#playing && this.#total) return this.#keepPace(passed / 1000);
        let left = passed / QUARTER_MS;
        while (left > 0 && this.#at !== this.#goal) {
            const direction = Math.sign(this.#goal - this.#at);
            const index = direction > 0 ? Math.floor(this.#at) : Math.ceil(this.#at) - 1;
            const length = Math.abs(this.#parts[index].quarters) === 2 ? HALF_MS / QUARTER_MS : 1;
            const boundary = direction > 0 ? Math.min(index + 1, this.#goal) : Math.max(index, this.#goal);
            if (Number.isInteger(this.#at)) this.#setOff(direction, boundary !== this.#goal);
            const needed = Math.abs(boundary - this.#at) * length;
            this.#at = left >= needed ? boundary : this.#at + (direction * left) / length;
            left -= needed;
        }
        if (this.#at !== this.#goal) return;
        this.#playing = false;
        this.#arrival = 0;
    }

    #keepPace(seconds: number) {
        this.#clock = Math.min(this.#total, this.#clock + seconds);
        this.#at = this.#placeAt(this.#clock);
        if (this.#clock === this.#total) this.finish();
    }

    #setOff(direction: number, goesOn: boolean) {
        const speeds: [number, number] = [this.#arrival, goesOn ? FLOW : 0];
        this.#arrival = speeds[1];
        this.#speeds = direction > 0 ? speeds : [speeds[1], speeds[0]];
    }

    #stopAt(at: number) {
        this.#playing = false;
        this.#arrival = 0;
        this.#at = at;
        this.#goal = at;
    }

    toggle() {
        if (this.#playing) return this.#stopAt(this.#at);
        if (this.atEnd) this.#restart();
        this.#clock = this.time;
        this.#speeds = [0, 0];
        this.#goal = this.#parts.length;
        this.#playing = !this.atEnd;
    }

    step(direction: 1 | -1) {
        if (direction === 1 ? this.atEnd : this.atStart) return;
        const from = !this.#playing && Math.sign(this.#goal - this.#at) === direction ? this.#goal : this.#at;
        const next = direction === 1 ? Math.floor(from) + 1 : Math.ceil(from) - 1;
        this.#playing = false;
        this.#goal = Math.min(this.#parts.length, Math.max(0, next));
    }

    goTo(move: number) {
        this.#stopAt(move);
    }

    finish() {
        this.#stopAt(this.#parts.length);
    }

    reset() {
        this.#restart();
        this.#latitude = 0;
        this.#longitude = 0;
    }

    #restart() {
        this.#clock = 0;
        this.#stopAt(0);
    }

    drag(across: number, down: number) {
        this.#longitude += across * DRAG;
        this.#latitude = Math.min(HIGHEST, Math.max(LOWEST, this.#latitude + down * DRAG));
    }
}
