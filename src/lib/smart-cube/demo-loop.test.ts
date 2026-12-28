import { describe, expect, it } from "vitest";
import { algSteps } from "./alg-steps";
import { demoFrame } from "./demo-loop";
import { findHold } from "./orientation";

const parts = (alg: string) => algSteps(alg, findHold("U", "F").quat)[0].parts;
const frames = (alg: string, once = false) =>
    Array.from({ length: 1000 }, (_, i) => demoFrame(parts(alg), i * 10, once));

describe("demo loop", () => {
    it("rests longer than it moves, and never jumps back without fading", () => {
        const all = frames("R");
        const cycle = all.slice(0, all.findIndex((frame, i) => i > 200 && frame.turned && frame.fade === 0));
        expect(cycle.filter((frame) => !frame.turned).length).toBeGreaterThan(cycle.length / 2);
        all.forEach((frame, i) => {
            if (!frame.turned && all[i - 1]?.turned) expect(all[i - 1].fade).toBeGreaterThan(0);
            if (!frame.turned && all[i - 1]?.turned) expect(all[i - 1].fade).toBeLessThan(0.05);
        });
    });

    it("always has an arrow, and one for each layer turned about the same axis", () => {
        expect(frames("R2").every(({ arrows }) => arrows.length === 1)).toBe(true);
        expect(frames("U D'").every(({ arrows }) => arrows.length === 2)).toBe(true);
        const axes = new Set(frames("y R").map(({ arrows }) => arrows[0].axis.map((n) => Math.round(n) || 0).join()));
        expect([...axes]).toEqual(["0,1,0", "1,0,0"]);
    });

    it("plays once when motion should be reduced", () => {
        expect(frames("R", true).slice(400).every(({ key }) => key === "rest")).toBe(true);
    });
});
