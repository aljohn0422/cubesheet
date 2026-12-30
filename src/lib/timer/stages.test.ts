import { describe, expect, it } from "vitest";
import { stageSplits } from "./stages";

describe("stage splits", () => {
    it("turns the ends into times that add up to the clock", () => {
        const splits = stageSplits([1504, 3009, 4500, 6000, 7509, 9000, 11200], 11456);
        expect(splits).toEqual({ cross: 1500, f2l: 6000, pairs: [1500, 1500, 1500, 1500], oll: 1500, pll: 2450 });
        expect(splits.cross! + splits.f2l! + splits.oll! + splits.pll!).toBe(11450);
    });

    it("leaves out what was not finished", () => {
        expect(stageSplits([1500, 3000], 9000)).toEqual({ cross: 1500, f2l: null, pairs: [1500, null, null, null], oll: null, pll: null });
        expect(stageSplits([1500, 3000, 4000, 5000, 6000, 7000], 9000).pll).toBeNull();
    });
});
