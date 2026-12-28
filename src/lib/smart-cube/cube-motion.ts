import { angleBetween, blend, conjugate, FACE_NORMALS, fromAxisAngle, IDENTITY, multiply, type Quat, type Vec3 } from "./orientation";
import { parseMove } from "./scramble-tracker";

export interface Shape {
    axis: Vec3;
    angles: Vec3;
}

interface Turn {
    axis: number;
    layer: number;
    from: number;
    start: number;
}

interface Slice {
    axis: number;
    start: Quat;
    core: number;
    reported: Record<number, number>;
    alone: number | null;
    since: number;
    lastTurn: number;
}

const WHOLE: Shape = { axis: [1, 0, 0], angles: [0, 0, 0] };

const degrees = (n: number) => (n * Math.PI) / 180;
const FOLLOW_MS = 45;
export const TURN_MS = 180;
const STILL = 0.0005;
const WINDOW_MS = 120;
const FAST = degrees(10);
const CALM = degrees(3);
const ALONG_AXIS = 0.94;
const WAIT_FOR_REPORT_MS = 170;
const PAIR_MS = 200;
const PAIR_WAIT_MS = 120;
const HALFWAY = degrees(45);
const SLICE_SETTLE_MS = 250;
const SLICE_MOST_MS = 1500;

const wrap = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));
const twist = (from: Quat, to: Quat, axis: number) => {
    const change = multiply(conjugate(from), to);
    return wrap(2 * Math.atan2(change[axis], change[3]));
};
const axisVector = (axis: number): Vec3 => [0, 1, 2].map((i) => (i === axis ? 1 : 0)) as Vec3;

export class CubeMotion {
    #target: Quat = IDENTITY;
    #shown: Quat = IDENTITY;
    #recent: { quat: Quat; at: number }[] = [];
    #held: { quat: Quat; since: number } | null = null;
    #armed = true;
    #turns: Turn[] = [];
    #slice: Slice | null = null;
    #lastStep = 0;
    #turnMs: number;

    constructor(turnMs = TURN_MS) {
        this.#turnMs = turnMs;
    }

    get orientation(): Quat {
        return this.#shown;
    }

    get outerOrientation(): Quat {
        if (!this.#slice) return this.#shown;
        return multiply(this.#shown, fromAxisAngle(axisVector(this.#slice.axis), this.shape(this.#lastStep).angles[2]));
    }

    get turning(): boolean {
        return this.#turns.length > 0 || this.#slice !== null;
    }

    place(quat: Quat) {
        this.#target = quat;
        this.#shown = quat;
        this.#recent = [];
        this.#held = null;
        this.stop();
    }

    stop() {
        this.#turns = [];
        this.#slice = null;
    }

    aim(quat: Quat, now: number) {
        this.#target = quat;
        this.#recent = [...this.#recent.filter(({ at }) => now - at <= WINDOW_MS), { quat, at: now }];
        const first = this.#recent[0].quat;
        const moved = angleBetween(first, quat);
        if (moved < CALM) this.#armed = true;
        if (this.#slice || this.#held || !this.#armed || moved < FAST) return;
        const change = multiply(conjugate(first), quat).slice(0, 3);
        if (Math.max(...change.map(Math.abs)) < ALONG_AXIS * Math.hypot(...change)) return;
        this.#held = { quat: first, since: now };
        this.#armed = false;
    }

    turn(move: string, now: number) {
        const { face, quarters } = parseMove(move);
        const normal = FACE_NORMALS[face];
        const axis = normal.findIndex((part) => part !== 0);
        const layer = normal[axis];
        const from = (layer * (quarters === 3 ? -1 : quarters) * Math.PI) / 2;

        if (this.#slice?.axis === axis) {
            this.#slice.reported[layer] += from;
            if (this.#slice.alone === -layer) this.#slice.alone = null;
            this.#slice.lastTurn = now;
            return;
        }
        this.#slice = null;

        const coreTurned = this.#held && twist(this.#held.quat, this.#target, axis) * Math.sign(from) >= FAST;
        const other = this.#turns.find(
            (turn) =>
                turn.axis === axis &&
                turn.layer === -layer &&
                Math.sign(turn.from) === Math.sign(from) &&
                now - turn.start < PAIR_MS,
        );
        const hasGyro = this.#recent.some(({ at }) => now - at < PAIR_MS);
        if (coreTurned || (other && hasGyro)) {
            const reported = { [layer]: from, [-layer]: other?.from ?? 0 };
            this.#slice = { axis, start: this.#shown, core: 0, reported, alone: other ? null : layer, since: now, lastTurn: now };
            this.#turns = [];
            this.#held = null;
            return;
        }

        const same = this.#turns.find((turn) => turn.axis === axis && turn.layer === layer);
        const pending = same ? this.#angle(same, now) : 0;
        this.#turns = this.#turns.filter((turn) => turn.axis === axis && turn !== same);
        this.#turns.push({ axis, layer, from: pending + from, start: now });
    }

    step(now: number): boolean {
        const elapsed = Math.min(100, now - this.#lastStep);
        this.#lastStep = now;
        if (this.#held && now - this.#held.since > WAIT_FOR_REPORT_MS) this.#held = null;
        const goal = this.#held?.quat ?? this.#target;
        const moved = angleBetween(this.#shown, goal) > STILL;
        if (moved) this.#shown = blend(this.#shown, goal, 1 - Math.exp(-elapsed / FOLLOW_MS));

        const wasTurning = this.turning;
        this.#turns = this.#turns.filter((turn) => now - turn.start < this.#turnMs);
        if (this.#slice) this.#followSlice(this.#slice, now);
        return moved || wasTurning;
    }

    #followSlice(slice: Slice, now: number) {
        slice.core += wrap(twist(slice.start, this.#shown, slice.axis) - slice.core);
        const since = now - slice.lastTurn;
        const settled = angleBetween(this.#shown, this.#target) < CALM;
        const single =
            slice.alone !== null &&
            since > PAIR_WAIT_MS &&
            Math.abs(twist(slice.start, this.#target, slice.axis)) < HALFWAY;
        if (!single && (since < SLICE_SETTLE_MS || !settled) && since < SLICE_MOST_MS) return;
        const { angles } = this.shape(now);
        this.#turns = [-1, 1].map((layer) => ({
            axis: slice.axis,
            layer,
            from: wrap(angles[layer + 1]),
            start: now,
        }));
        this.#slice = null;
    }

    #angle(turn: Turn, now: number): number {
        const progress = Math.min(1, Math.max(0, (now - turn.start) / this.#turnMs));
        return turn.from * (1 - progress) ** 2;
    }

    #sideAngle({ reported, core, alone, since }: Slice, layer: number, now: number): number {
        const angle = reported[layer] - core;
        if (alone !== -layer) return angle;
        const share = Math.min(1, Math.max(0, (now - since - PAIR_WAIT_MS) / this.#turnMs));
        return angle * (1 - share) ** 2;
    }

    shape(now: number): Shape {
        const slice = this.#slice;
        if (slice) {
            return {
                axis: axisVector(slice.axis),
                angles: [this.#sideAngle(slice, -1, now), 0, this.#sideAngle(slice, 1, now)],
            };
        }
        if (this.#turns.length === 0) return WHOLE;
        const angles: Vec3 = [0, 0, 0];
        for (const turn of this.#turns) angles[turn.layer + 1] = this.#angle(turn, now);
        return { axis: axisVector(this.#turns[0].axis), angles };
    }
}
