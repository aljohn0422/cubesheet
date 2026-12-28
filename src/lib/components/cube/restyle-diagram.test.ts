import { describe, expect, it } from "vitest";
import { ColorCode } from "sr-visualizer/dist/lib/colors";
import { PAINT, roundSticker } from "./restyle-diagram";

describe("restyling a diagram", () => {
    it("repaints every colour sr-visualizer uses for a sticker", () => {
        const used = [ColorCode.Yellow, ColorCode.Red, ColorCode.Blue, ColorCode.Green, ColorCode.Orange, ColorCode.White, ColorCode.DarkGray];
        expect(Object.keys(PAINT).toSorted()).toEqual(used.map((color) => color.toLowerCase()).toSorted());
    });

    it("keeps a rounded sticker in the middle of its place, and inside the gap to the next one", () => {
        const { corners, stroke } = roundSticker([[0, 0], [1, 0], [1, 1], [0, 1]]);
        expect(corners[0][0] + corners[2][0]).toBeCloseTo(1);
        const width = corners[1][0] - corners[0][0] + stroke;
        expect(width).toBeGreaterThan(1);
        expect(width).toBeLessThan(1 / 0.85);
    });
});
