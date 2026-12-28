import { describe, expect, it } from "vitest";
import { CubeMotion } from "./cube-motion";
import { angleBetween, fromAxisAngle, IDENTITY, multiply } from "./orientation";

const degrees = (n: number) => (n * Math.PI) / 180;
const about = (n: number) => fromAxisAngle([1, 0, 0], degrees(n));

function play(core: (at: number) => number, reports: Record<number, string[]>, until: number) {
    const motion = new CubeMotion();
    motion.place(IDENTITY);
    const done: Record<string, number> = { "1": 0, "-1": 0 };
    const outer: number[] = [];
    const start = 1000;
    for (let at = -300; at <= until; at += 10) {
        const now = start + at;
        if (at % 30 === 0) motion.aim(about(core(at)), now);
        for (const move of reports[at] ?? []) {
            motion.turn(move, now);
            const layer = move[0] === "R" ? 1 : -1;
            done[layer] += layer * (move.endsWith("'") ? -1 : 1) * 90;
        }
        motion.step(now);
        const { angles } = motion.shape(now);
        for (const layer of [-1, 1]) {
            const seen = multiply(multiply(motion.orientation, about((angles[layer + 1] * 180) / Math.PI)), about(-done[layer]));
            outer.push((angleBetween(IDENTITY, seen) * 180) / Math.PI);
        }
    }
    return { motion, worst: Math.max(...outer), end: motion.shape(start + until), at: start + until };
}

const ramp = (length: number, size: number) => (at: number) => size * Math.min(1, Math.max(0, at / length));

describe("slice turns", () => {
    it.each([
        ["M", ramp(120, 90), { 80: ["R"], 100: ["L'"] }],
        ["M reported together", ramp(120, 90), { 110: ["R", "L'"] }],
        ["M2", ramp(260, 180), { 80: ["R"], 100: ["L'"], 200: ["R"], 220: ["L'"] }],
        ["M and back", (at: number) => ramp(120, 90)(at) - ramp(120, 90)(at - 300), { 80: ["R"], 100: ["L'"], 380: ["R'"], 400: ["L"] }],
    ] as [string, (at: number) => number, Record<number, string[]>][])("%s leaves the outer layers where they are", (_, core, reports) => {
        const { worst, end, motion, at } = play(core, reports, 1500);
        expect(worst).toBeLessThan(12);
        expect(Math.max(...end.angles.map(Math.abs))).toBeLessThan(0.001);
        expect(angleBetween(motion.orientation, about(core(at)))).toBeLessThan(0.02);
    });

    it("lets the far side go along in a wide move", () => {
        const motion = new CubeMotion();
        motion.place(IDENTITY);
        const far: number[] = [];
        for (let at = -300; at <= 1000; at += 10) {
            if (at % 30 === 0) motion.aim(about(-ramp(120, 90)(at)), 1000 + at);
            if (at === 80) motion.turn("L", 1000 + at);
            motion.step(1000 + at);
            const { angles } = motion.shape(1000 + at);
            far.push(angles[2]);
            if (at >= 540) expect(Math.abs(angles[2])).toBeLessThan(0.02);
        }
        expect(Math.max(...far.map(Math.abs))).toBeLessThan(degrees(90));
        expect(angleBetween(motion.orientation, about(-90))).toBeLessThan(0.02);
    });

    it("does not hold up a single turn that jerked the cube", () => {
        const motion = new CubeMotion();
        motion.place(IDENTITY);
        const jerk = (at: number) => 14 * Math.max(0, 1 - Math.abs(at - 60) / 60);
        for (let at = -300; at <= 390; at += 10) {
            if (at % 30 === 0) motion.aim(about(jerk(at)), 1000 + at);
            if (at === 60) motion.turn("R", 1000 + at);
            motion.step(1000 + at);
        }
        expect(motion.turning).toBe(false);
    });

    it("turns at once but still keeps the sides in place when motion is reduced", () => {
        const motion = new CubeMotion(1);
        motion.turn("R", 0);
        motion.step(20);
        expect(motion.turning).toBe(false);
    });

    it("still follows a rotation of the whole cube", () => {
        const { motion } = play(ramp(300, 90), {}, 700);
        expect(angleBetween(motion.orientation, about(90))).toBeLessThan(0.02);
    });
});

describe("face turns", () => {
    it("animate on two opposite layers at once", () => {
        const motion = new CubeMotion();
        motion.turn("R", 0);
        motion.turn("L", 50);
        const { angles } = motion.shape(60);
        expect(angles[2]).toBeGreaterThan(0.3);
        expect(angles[0]).toBeLessThan(-0.3);
        motion.step(400);
        expect(motion.turning).toBe(false);
    });
});
