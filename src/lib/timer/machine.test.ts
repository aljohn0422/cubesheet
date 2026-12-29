import { describe, expect, it } from "vitest";
import { elapsed, HOLD_MS, inspectingSince, inspectionPenalty, inspectionText, REST, step, type Input, type Phase, type Step } from "./machine";

function run(inputs: Input[], from: Phase = REST) {
    let phase = from;
    const finished: Step["finished"][] = [];
    for (const input of inputs) {
        const next = step(phase, input);
        phase = next.phase;
        if (next.finished !== undefined) finished.push(next.finished);
    }
    return { phase, finished };
}

describe("timer machine", () => {
    it("starts on release after holding long enough, and stops on the next press", () => {
        const r = run([
            { type: "press", at: 0 },
            { type: "tick", at: HOLD_MS },
            { type: "release", at: 1000 },
            { type: "tick", at: 5000 },
            { type: "press", at: 13345.6 },
            { type: "release", at: 13400 },
        ]);
        expect(r.finished).toEqual([{ timeMs: 12346, penalty: "OK" }]);
        expect(r.phase).toEqual(REST);
    });

    it("does not start when released too early", () => {
        const r = run([
            { type: "press", at: 0 },
            { type: "tick", at: HOLD_MS - 1 },
            { type: "release", at: HOLD_MS - 1 },
        ]);
        expect(r.phase).toEqual(REST);
        expect(r.finished).toEqual([]);
    });

    it("starts on a late enough release even if no tick arrived", () => {
        expect(run([{ type: "press", at: 0 }, { type: "release", at: HOLD_MS }]).phase).toEqual({ name: "running", start: HOLD_MS, penalty: "OK" });
    });

    it("becomes ready on a repeated press after the hold time", () => {
        expect(run([{ type: "press", at: 0 }, { type: "press", at: HOLD_MS }]).phase).toEqual({ name: "ready" });
    });

    it("waits for the stopping key to be released before a new hold", () => {
        const r = run([{ type: "press", at: 10 }, { type: "tick", at: 9999 }], { name: "stopping" });
        expect(r.phase).toEqual({ name: "stopping" });
    });

    it("cancels a hold but not a running solve", () => {
        const running: Phase = { name: "running", start: 0, penalty: "OK" };
        expect(step({ name: "ready" }, { type: "cancel" }).phase).toEqual(REST);
        expect(step({ name: "holding", since: 0 }, { type: "cancel" }).phase).toEqual(REST);
        expect(step({ name: "stopping" }, { type: "cancel" }).phase).toEqual(REST);
        expect(step(running, { type: "cancel" }).phase).toEqual(running);
    });

    it("reports elapsed time only while running", () => {
        expect(elapsed({ name: "running", start: 100, penalty: "OK" }, 1600)).toBe(1500);
        expect(elapsed({ name: "ready" }, 1600)).toBe(0);
    });
});

describe("inspection", () => {
    const begun: Input[] = [
        { type: "press", at: 0, inspect: true },
        { type: "release", at: 100 },
    ];
    const solveAt = (release: number): Input[] => [
        ...begun,
        { type: "press", at: release - HOLD_MS },
        { type: "release", at: release },
        { type: "press", at: release + 9000 },
    ];

    it("starts on a tap, however long, and not the clock", () => {
        expect(run(begun).phase).toEqual({ name: "inspecting", from: 100 });
        expect(run([{ type: "press", at: 0, inspect: true }, { type: "tick", at: 5000 }, { type: "release", at: 5000 }]).phase).toEqual({ name: "inspecting", from: 5000 });
    });

    it("runs on while the hands are down and after a hold that was too short", () => {
        const holding = run([...begun, { type: "press", at: 4000 }]).phase;
        expect(inspectingSince(holding)).toBe(100);
        expect(inspectingSince(step(holding, { type: "tick", at: 4000 + HOLD_MS }).phase)).toBe(100);
        expect(step(holding, { type: "release", at: 4100 }).phase).toEqual({ name: "inspecting", from: 100 });
        expect(step(holding, { type: "cancel" }).phase).toEqual({ name: "inspecting", from: 100 });
    });

    it("gives +2 after 15 seconds and DNF after 17", () => {
        expect(run(solveAt(15_100)).finished).toEqual([{ timeMs: 9000, penalty: "OK" }]);
        expect(run(solveAt(15_101)).finished).toEqual([{ timeMs: 9000, penalty: "+2" }]);
        expect(run(solveAt(17_100)).finished).toEqual([{ timeMs: 9000, penalty: "+2" }]);
        expect(run(solveAt(17_101)).finished).toEqual([{ timeMs: 9000, penalty: "DNF" }]);
        expect(inspectionPenalty(0)).toBe("OK");
    });

    it("counts down whole seconds, then names the penalty", () => {
        expect([0, 1, 1000, 14_999, 15_000, 15_001, 17_001].map(inspectionText)).toEqual(["15", "15", "14", "1", "1", "+2", "DNF"]);
    });

    it("is left by abandoning it or by a tap turned into a swipe, but survives a lost window", () => {
        expect(run([...begun, { type: "abandon" }]).phase).toEqual(REST);
        expect(run([...begun, { type: "press", at: 200 }, { type: "abandon" }]).phase).toEqual(REST);
        expect(run([{ type: "press", at: 0, inspect: true }, { type: "cancel" }]).phase).toEqual(REST);
        expect(run([...begun, { type: "cancel" }]).phase).toEqual({ name: "inspecting", from: 100 });
    });
});
