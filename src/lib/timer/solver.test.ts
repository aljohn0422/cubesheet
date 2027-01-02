import { describe, expect, it } from "vitest";
import { heard, readSize, solutionText, verdict } from "./solver";

describe("solve reader", () => {
    it("reads what comes back", () => {
        expect(heard({ type: "answer", found: false, sure: false, solve: 1 }, 1)).toEqual({ state: "failed" });
        expect(heard({ type: "failed", solve: 1 }, 1)).toEqual({ state: "failed" });
        expect(heard({ type: "answer", found: true, sure: true, solve: 1 }, 1)).toMatchObject({ state: "done", answer: { sure: true } });
    });

    it("leaves out the answer of the solve before", () => {
        expect(heard({ type: "answer", found: true, sure: true, solve: 1 }, 2)).toBeNull();
    });

    it("makes large pictures smaller and leaves small ones", () => {
        expect(readSize(1920, 1080)).toEqual([1280, 720]);
        expect(readSize(1080, 1920)).toEqual([720, 1280]);
        expect(readSize(640, 480)).toEqual([640, 480]);
    });

    it("writes the turns after how the cube is held", () => {
        expect(solutionText({ found: true, sure: true, hold: "x' y", solution: ["F", "L'"] })).toBe("x' y F L'");
        expect(solutionText({ found: true, sure: true, hold: "", solution: ["F"] })).toBe("F");
    });

    it("warns when the scramble differs or the answer is not sure", () => {
        expect(verdict({ found: true, sure: true, same: true })).toBe("");
        expect(verdict({ found: true, sure: true, same: null })).toBe("");
        expect(verdict({ found: true, sure: true, same: false })).toContain("對不上");
        expect(verdict({ found: true, sure: false, same: true })).toContain("不太確定");
    });
});
