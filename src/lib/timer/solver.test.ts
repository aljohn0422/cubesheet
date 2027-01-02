import { describe, expect, it } from "vitest";
import { heard, liveNote, speedText, readSize, solutionText, stagesOf, startOf, verdict, outsideOf, sidesOf, type Seen } from "./solver";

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
        expect(
            solutionText({
                found: true,
                sure: true,
                hold: "x' y",
                solution: ["F", "L'"],
            }),
        ).toBe("x' y F L'");
        expect(solutionText({ found: true, sure: true, hold: "", solution: ["F"] })).toBe("F");
    });

    const staged = {
        found: true,
        sure: true,
        hold: "x'",
        solution: ["F", "D", "U", "R", "U'"],
        times: [0.3, 0.9, 1.5, 2, 3.1],
    };

    it("writes each stage on its own line", () => {
        expect(
            solutionText({
                ...staged,
                stages: [
                    ["Cross", 2],
                    ["PLL", 5],
                ],
            }),
        ).toBe("x' // inspection\nF D // Cross\nU R U' // PLL");
    });

    it("starts the text with the scramble", () => {
        expect(solutionText({ found: true, sure: true, solution: ["F"] }, "R U")).toBe("R U\nF");
        expect(solutionText({ ...staged, stages: [["Cross", 5]] }, "R U")).toBe("R U\nx' // inspection\nF D U R U' // Cross");
    });

    it("starts from what was seen when that is not the scramble given", () => {
        expect(startOf({ found: true, sure: true, same: true, scramble: "R R" }, "R2")).toBe("R2");
        expect(startOf({ found: true, sure: true, same: false, scramble: "U R R' U L L L" }, "R2")).toBe("U2 L'");
    });

    it("gives the stages the whole time between them", () => {
        const [cross, oll, pll] = stagesOf(
            {
                ...staged,
                stages: [
                    ["Cross", 2],
                    ["OLL", 4],
                    ["PLL", 5],
                ],
            },
            3000,
        );
        expect(cross).toEqual({
            name: "Cross",
            turns: ["F", "D"],
            count: 2,
            seconds: 0.9,
        });
        expect(oll.turns).toEqual(["U", "R"]);
        expect(oll.seconds).toBeCloseTo(1.1);
        expect(pll.seconds).toBeCloseTo(1);
        expect(stagesOf(staged, 3000)).toEqual([]);
    });

    it("warns when the scramble differs or the answer is not sure", () => {
        expect(verdict({ found: true, sure: true, same: true })).toBe("");
        expect(verdict({ found: true, sure: true, same: null })).toBe("");
        expect(verdict({ found: true, sure: true, same: false })).toContain("對不上");
        expect(verdict({ found: true, sure: false, same: true })).toBe("");
        expect(verdict({ found: true, sure: false, same: null })).toContain("可能有錯");
    });
});

describe("the cube outside the picture", () => {
    it("joins what is close together and names the side", () => {
        const seen = [-0.1, 0, 0.1, 0.2, 0.3, 0.4, 1].map((at): Seen => [at, at > 0 && at !== 0.3 ? 0.4 : 0.02, 0, 0, 0.05, 0.3]);
        const { spans, seconds, edges } = outsideOf(seen, 1050);
        expect(spans.map((span) => span.map((t) => Number(t.toFixed(2))))).toEqual([
            [0.1, 0.5],
            [1, 1.05],
        ]);
        expect([seconds.toFixed(1), sidesOf(edges), sidesOf(9)]).toEqual(["0.4", "上方", "上方、右側"]);
        expect(outsideOf(undefined, 1000)).toEqual({
            spans: [],
            seconds: 0,
            edges: 0,
        });
    });
});

describe("the steps while the solve goes on", () => {
    it("says why nothing is added", () => {
        expect(liveNote({ started: true, followed: true, words: ["R"] })).toBe("");
        expect(liveNote({ started: true, followed: false, words: ["R"] })).toBe("跟丟了，停錶後再算");
        expect(liveNote({ started: false, followed: false, words: [] })).toBe("沒看清楚打亂，停錶後再算");
    });

    it("compares the slower half of the work with the time between pictures", () => {
        expect(speedText({ fps: 30, eyes: 12, think: 20, behind: 310 })).toContain("33 以內才夠快，這次跟得上，畫面到顯示 0.3 秒");
        expect(speedText({ fps: 30, eyes: 12, think: 38, behind: 3200 })).toContain("這次跟不上");
    });
});
