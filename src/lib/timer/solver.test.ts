import { describe, expect, it } from "vitest";
import { heard, picture, solutionText, verdict } from "./solver";

describe("solver link", () => {
    it("puts the time before the picture", () => {
        const sent = picture(1234.5, new Uint8Array([1, 2, 3]).buffer);
        expect(new DataView(sent.buffer).getFloat64(0, true)).toBe(1234.5);
        expect([...sent.slice(8)]).toEqual([1, 2, 3]);
    });

    it("reads what the solver says", () => {
        expect(heard('{"type":"ready"}', 1)).toEqual({ state: "ready" });
        expect(heard('{"type":"answer","found":false,"sure":false,"solve":1}', 1)).toEqual({ state: "failed" });
        expect(heard('{"type":"answer","found":true,"sure":true,"solve":1}', 1)).toMatchObject({ state: "done", answer: { sure: true } });
    });

    it("leaves out the answer of the solve before", () => {
        expect(heard('{"type":"answer","found":true,"sure":true,"solve":1}', 2)).toBeNull();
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
