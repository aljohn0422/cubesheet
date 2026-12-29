import type { Part } from "./alg-steps";
import type { Shape } from "./cube-motion";
import { HOME, turnPieces, turningShape } from "./cube-state";
import { smoothstep, type Quat } from "./orientation";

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

const BLINK = 900;
const FAINTEST = 0.08;

export function blinkAt(elapsed: number): number {
    const wave = 0.5 + 0.5 * Math.cos((2 * Math.PI * Math.max(0, elapsed)) / BLINK);
    return Math.max(FAINTEST, Math.min(1, wave * 2));
}

const lineOf = ({ axis }: Part) => axis.map(Math.abs).join();

function turnedBy(parts: Part[], progress: number[], moving: number) {
    return {
        rotations: parts.reduce((rotations, part, i) => (progress[i] === 0 ? rotations : turnPieces(rotations, part, progress[i])), HOME),
        shape: turningShape(parts[moving], progress[moving] % 1),
    };
}

export function demoFrame(parts: Part[], elapsed: number, once: boolean): DemoFrame {
    const arrowsBeside = (moving: number) => parts.filter((part) => lineOf(part) === lineOf(parts[moving]));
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
