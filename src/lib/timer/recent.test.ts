import { describe, expect, it } from "vitest";
import { recentCurve } from "./recent";
import type { Result } from "./stats";

const wave = (n: number): Result[] => Array.from({ length: n }, (_, i) => 14000 + (i % 7) * 500);

describe("recentCurve", () => {
    it("waits until there are five averages of 12", () => {
        expect(recentCurve([], 100, 50)).toBeNull();
        expect(recentCurve(wave(15), 100, 50)).toBeNull();
        expect(recentCurve(wave(16), 100, 50)?.line).toHaveLength(5);
    });

    it("spans the whole width with the last 60 solves", () => {
        const { line } = recentCurve(wave(300), 100, 50)!;
        expect(line).toHaveLength(60);
        expect(line[0].x).toBe(0);
        expect(line.at(-1)!.x).toBe(100);
    });

    it("draws faster times lower", () => {
        const { line } = recentCurve(Array.from({ length: 80 }, (_, i) => 20000 - i * 50), 100, 50)!;
        expect(line.at(-1)!.y).toBeGreaterThan(line[0].y);
    });

    it("keeps its shape when a stray solve is far off", () => {
        const results = wave(100);
        const usual = recentCurve(results, 100, 50)!;
        results[70] = 320;
        const strayed = recentCurve(results, 100, 50)!;
        expect(strayed.dots).toHaveLength(usual.dots.length - 1);
        expect(Math.abs(strayed.line[20].y - usual.line[20].y)).toBeLessThan(5);
    });

    it("leaves out DNF solves and DNF averages", () => {
        const results = wave(60);
        results[40] = results[41] = "DNF";
        const { line, dots } = recentCurve(results, 100, 50)!;
        expect(dots).toHaveLength(47);
        expect(line).toHaveLength(49 - 11);
    });

    it("stays inside the box and in the middle when every time is the same", () => {
        const { line } = recentCurve(Array(40).fill(15000), 100, 50)!;
        expect(line.every((p) => p.y === 25)).toBe(true);
    });
});
