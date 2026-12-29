import { describe, expect, it } from "vitest";
import { elapsed, HOLD_MS, REST, step, type Input, type Phase } from "./machine";

function run(inputs: Input[], from: Phase = REST) {
    let phase = from;
    const finished: number[] = [];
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
        expect(r.finished).toEqual([12346]);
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
        expect(run([{ type: "press", at: 0 }, { type: "release", at: HOLD_MS }]).phase).toEqual({ name: "running", start: HOLD_MS });
    });

    it("becomes ready on a repeated press after the hold time", () => {
        expect(run([{ type: "press", at: 0 }, { type: "press", at: HOLD_MS }]).phase).toEqual({ name: "ready" });
    });

    it("waits for the stopping key to be released before a new hold", () => {
        const r = run([{ type: "press", at: 10 }, { type: "tick", at: 9999 }], { name: "stopping" });
        expect(r.phase).toEqual({ name: "stopping" });
    });

    it("cancels a hold but not a running solve", () => {
        expect(step({ name: "ready" }, { type: "cancel" }).phase).toEqual(REST);
        expect(step({ name: "holding", since: 0 }, { type: "cancel" }).phase).toEqual(REST);
        expect(step({ name: "stopping" }, { type: "cancel" }).phase).toEqual(REST);
        expect(step({ name: "running", start: 0 }, { type: "cancel" }).phase).toEqual({ name: "running", start: 0 });
    });

    it("reports elapsed time only while running", () => {
        expect(elapsed({ name: "running", start: 100 }, 1600)).toBe(1500);
        expect(elapsed({ name: "ready" }, 1600)).toBe(0);
    });
});
