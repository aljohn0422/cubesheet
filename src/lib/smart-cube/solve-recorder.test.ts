import { describe, expect, it } from "vitest";
import { invertAlg } from "$lib/cube/cube-state";
import { SOLVED } from "$lib/cube/faces";
import { afterMoves, SolveRecorder } from "./solve-recorder";

const quarters = (alg: string) => alg.split(" ").flatMap((move) => (move.endsWith("2") ? [move[0], move[0]] : [move]));

const CROSS = "F D R' B2 L D'";
const PAIRS = ["U R U' R'", "U' L' U L", "R' U R", "L U' L'"];
const OLL = "F R U R' U' F'";
const PLL = "R U R' U' R' F R2 U' R' U' R U R' F' U";
const STEPS = [CROSS, ...PAIRS, OLL, PLL];

const NEXT_FACE: Record<string, string> = { U: "R", R: "F", F: "U", D: "L", L: "B", B: "D" };
const recoloured = (alg: string) => alg.replace(/[URFDLB]/g, (face) => NEXT_FACE[face]);

const scrambled = (steps: string[]) => afterMoves(SOLVED, quarters(invertAlg(steps.join(" "))));

function solve(steps: string[], { until = Infinity, together = 1 } = {}) {
    const recorder = new SolveRecorder();
    let state = scrambled(steps);
    let at = 1000;
    const ends: number[] = [];
    recorder.start(at, state);
    for (const step of steps) {
        const moves = quarters(step);
        for (let i = 0; i < moves.length; i += together) {
            const sent = moves.slice(i, i + together);
            at += 100;
            if (at - 1000 > until) break;
            const next = afterMoves(state, sent);
            recorder.turn(at, state, sent, next);
            state = next;
        }
        ends.push(at - 1000);
    }
    return { recorder, ends, state };
}

describe("solve recorder", () => {
    it("finds when each of the seven stages ended", () => {
        const { recorder, ends, state } = solve(STEPS);
        expect(state).toBe(SOLVED);
        expect(recorder.stages(9000)).toEqual(ends);
    });

    it("works for a cross of any colour", () => {
        let steps = STEPS;
        for (let turn = 0; turn < 2; turn++) {
            steps = steps.map(recoloured);
            const { recorder, ends } = solve(steps);
            expect(recorder.stages(9000)).toEqual(ends);
        }
    });

    it("gives a skipped stage no time of its own", () => {
        const { recorder, ends } = solve([CROSS, ...PAIRS, PLL]);
        const stages = recorder.stages(9000)!;
        expect(stages).toHaveLength(7);
        expect(stages[5]).toBe(stages[4]);
        expect(stages[4]).toBe(ends[4]);
    });

    it("sees a stage that ended inside one message", () => {
        const { recorder } = solve(STEPS, { together: 3 });
        expect(recorder.stages(9000)).toHaveLength(7);
    });

    it("stops at the last finished stage of an unsolved cube", () => {
        const { recorder, ends } = solve(STEPS, { until: 1700 });
        const reached = ends.filter((end, i) => end <= 1700 && ends.indexOf(end) === i);
        expect(recorder.stages(9000)).toEqual(reached.slice(0, recorder.stages(9000)!.length));
        expect(recorder.stages(9000)!.length).toBeLessThan(6);
    });

    it("never passes the time on the clock", () => {
        const { recorder, ends } = solve(STEPS);
        const stop = ends[6] - 50;
        expect(recorder.stages(stop)).toEqual([...ends.slice(0, 6), stop]);
    });

    it("has nothing without a cube, with a solved cube, or after losing it", () => {
        const recorder = new SolveRecorder();
        recorder.start(0, null);
        recorder.turn(10, SOLVED, ["R"], afterMoves(SOLVED, ["R"]));
        expect(recorder.stages(5000)).toBeNull();
        recorder.start(0, SOLVED);
        recorder.turn(10, SOLVED, ["R"], afterMoves(SOLVED, ["R"]));
        recorder.turn(20, afterMoves(SOLVED, ["R"]), ["R'"], SOLVED);
        expect(recorder.stages(5000)).toBeNull();
        const lost = solve(STEPS).recorder;
        lost.forget();
        expect(lost.stages(9000)).toBeNull();
    });
});
