import type { Part } from "./alg-steps";
import { PIECES } from "./cube-geometry";
import type { Shape } from "./cube-motion";
import { fromAxisAngle, IDENTITY, multiply, rotate, type Quat, type Vec3 } from "./orientation";

export interface DemoFrame {
    key: string;
    turned: { rotations: Quat[]; shape: Shape } | null;
    fade: number;
    arrows: Part[];
    startArrows: Part[];
}

export const DEMO_WAIT = 500;
const QUARTER = 700;
const HALF = 1100;
const GAP = 150;
const HOLD = 450;
const FADE = 400;
const REST = 2600;

const smoothstep = (n: number) => n * n * (3 - 2 * n);
const roundedAxis = (axis: Vec3) => axis.map(Math.round) as Vec3;

function turnedBy(parts: Part[], progress: number[], moving: number) {
    const { axis, layers, quarters } = parts[moving];
    const angle = ((progress[moving] % 1) * quarters * Math.PI) / 2;
    const shape = {
        axis: roundedAxis(axis),
        angles: [-1, 0, 1].map((layer) => (layers.includes(layer) ? angle : 0)) as Vec3,
    };
    const rotations = PIECES.map((piece) =>
        parts.reduce<Quat>((rotation, part, i) => {
            const layer = Math.round(rotate(rotation, piece.position).reduce((sum, n, k) => sum + n * part.axis[k], 0));
            if (progress[i] === 0 || !part.layers.includes(layer)) return rotation;
            return multiply(fromAxisAngle(part.axis, (progress[i] * part.quarters * Math.PI) / 2), rotation);
        }, IDENTITY),
    );
    return { rotations, shape };
}

export function demoFrame(parts: Part[], elapsed: number, once: boolean): DemoFrame {
    const arrowsBeside = (moving: number) => {
        const axis = roundedAxis(parts[moving].axis).map(Math.abs).join();
        return parts.filter((part) => roundedAxis(part.axis).map(Math.abs).join() === axis);
    };
    const startArrows = arrowsBeside(0);
    const resting = { key: "rest", turned: null, fade: 0, arrows: startArrows, startArrows };
    const lengths = parts.map((part) => (Math.abs(part.quarters) === 2 ? HALF : QUARTER) + GAP);
    const turning = lengths.reduce((sum, length) => sum + length, 0) + HOLD;
    const cycle = turning + FADE + REST;
    if (elapsed < 0 || (once && elapsed > turning + FADE)) return resting;

    let left = elapsed % cycle;
    if (left >= turning + FADE) return resting;
    const fade = left > turning ? 1 - smoothstep((left - turning) / FADE) : 0;
    const progress = lengths.map((length) => {
        const share = Math.min(1, Math.max(0, left / (length - GAP)));
        left -= length;
        return smoothstep(share);
    });
    const unfinished = progress.findIndex((share) => share < 1);
    const moving = unfinished < 0 ? parts.length - 1 : unfinished;
    return {
        key: `${progress.join()} ${fade}`,
        turned: turnedBy(parts, progress, moving),
        fade,
        arrows: arrowsBeside(moving),
        startArrows,
    };
}
