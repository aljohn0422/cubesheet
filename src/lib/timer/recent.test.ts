import { describe, expect, it } from "vitest";
import { recentCurve, smoothPath } from "./recent";
import type { Result } from "./stats";

const wave = (n: number): Result[] => Array.from({ length: n }, (_, i) => 14000 + (i % 7) * 500);

describe("recentCurve", () => {
    it("waits until there are five averages of 12", () => {
        expect(recentCurve([], 100, 50)).toBeNull();
        expect(recentCurve(wave(15), 100, 50)).toBeNull();
        expect(recentCurve(wave(16), 100, 50)).toHaveLength(5);
    });

    it("spans the whole width with the last 60 solves", () => {
        const line = recentCurve(wave(300), 100, 50)!;
        expect(line).toHaveLength(60);
        expect(line[0].x).toBe(0);
        expect(line.at(-1)!.x).toBe(100);
    });

    it("draws faster times lower and stays inside the box", () => {
        const line = recentCurve(Array.from({ length: 80 }, (_, i) => 20000 - i * 50), 100, 50)!;
        expect(line[0].y).toBeCloseTo(0);
        expect(line.at(-1)!.y).toBeCloseTo(50);
    });

    it("hardly moves when one solve is far off", () => {
        const results = Array.from({ length: 100 }, (_, i) => 20000 - i * 50);
        const usual = recentCurve(results, 100, 50)!;
        results[70] = 320;
        const strayed = recentCurve(results, 100, 50)!;
        usual.forEach((p, i) => expect(Math.abs(strayed[i].y - p.y)).toBeLessThan(5));
    });

    it("leaves out DNF averages", () => {
        const results = wave(60);
        results[40] = results[41] = "DNF";
        expect(recentCurve(results, 100, 50)).toHaveLength(49 - 11);
    });

    it("turns solve to solve jitter into broad swells", () => {
        const jitter = Array.from({ length: 100 }, (_, i) => 15000 + 3000 * Math.sin(i / 9) + (i % 3) * 900);
        const line = recentCurve(jitter, 100, 50)!;
        const turns = line.slice(2).filter((p, i) => (p.y - line[i + 1].y) * (line[i + 1].y - line[i].y) < 0);
        expect(turns.length).toBeLessThanOrEqual(3);
    });

    it("runs through the middle when every time is the same", () => {
        expect(recentCurve(Array(40).fill(15000), 100, 50)!.every((p) => Math.abs(p.y - 25) < 0.01)).toBe(true);
    });
});

describe("smoothPath", () => {
    it("starts and ends on the outer points and bends at the ones between", () => {
        expect(smoothPath([{ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 20, y: 0 }])).toBe("M0 0L5 5Q10 10 15 5L20 0");
        expect(smoothPath([{ x: 0, y: 0 }])).toBe("");
    });
});
