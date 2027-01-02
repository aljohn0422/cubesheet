import { describe, expect, it } from "vitest";
import { areaPath, nearest, speedAt, speedCurve } from "./tempo";

describe("tempo of a solve", () => {
    it("reads a steady pace as that many turns a second", () => {
        const steady = Array.from({ length: 41 }, (_, i) => i / 8);
        expect(speedAt(steady, 2.5)).toBeCloseTo(8, 1);
    });

    it("falls to nothing in a long pause", () => {
        expect(speedAt([0, 0.1, 4, 4.1], 2)).toBe(0);
    });

    it("covers the whole solve", () => {
        const curve = speedCurve([1, 2], 4, 8);
        expect(curve).toHaveLength(9);
        expect(curve[0].t).toBe(0);
        expect(curve[8].t).toBe(4);
    });

    it("finds the turn closest to a time", () => {
        expect(nearest([0.5, 1, 3], 1.9)).toBe(1);
        expect(nearest([0.5, 1, 3], 9)).toBe(2);
    });

    it("closes the area on its base", () => {
        expect(areaPath([{ x: 0, y: 5 }, { x: 10, y: 2 }], 20)).toBe("M0.0 20L0.0 5.0L10.0 2.0L10.0 20Z");
        expect(areaPath([], 20)).toBe("");
    });
});
