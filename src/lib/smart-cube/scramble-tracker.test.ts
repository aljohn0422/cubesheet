import { describe, expect, it } from "vitest";
import { FACES, findHold, HOLDS, type Hold } from "$lib/cube/orientation";
import { ScrambleTracker } from "./scramble-tracker";

const SCRAMBLE = "R2 L U' F2 D B' R U2 L' F D2 B";

function reported(move: string, hold: Hold): string[] {
    const face = FACES.find((f) => hold.playerFace[f] === move[0])!;
    if (move.endsWith("2")) return [face, face];
    return [face + move.slice(1)];
}

const play = (tracker: ScrambleTracker, moves: string, hold: Hold) =>
    moves.split(" ").flatMap((move) => reported(move, hold)).map((move) => tracker.turn(move));

describe("scramble tracker", () => {
    it("finds the hold from any of the 24 and finishes", () => {
        for (const hold of HOLDS) {
            const tracker = new ScrambleTracker(SCRAMBLE);
            play(tracker, "R2 L", hold);
            expect(tracker.progress.hold).toBeNull();
            expect(play(tracker, "U'", hold)).toEqual([true]);
            expect(tracker.progress.hold).toBe(hold);
            play(tracker, "F2 D B' R U2 L' F D2 B", hold);
            expect(tracker.progress).toMatchObject({ finished: true, offTrack: false, hold });
        }
    });

    it("accepts parallel moves in either order", () => {
        const tracker = new ScrambleTracker(SCRAMBLE);
        play(tracker, "L R2 U'", findHold("D", "B"));
        expect(tracker.progress.hold).toBe(findHold("D", "B"));
        expect(tracker.progress.done.slice(0, 4)).toEqual([true, true, true, false]);
    });

    it("says how to undo a wrong turn and recovers", () => {
        const hold = findHold("D", "B");
        const tracker = new ScrambleTracker(SCRAMBLE);
        play(tracker, "R2 L U'", hold);
        expect(play(tracker, "R", hold)).toEqual([false]);
        play(tracker, "F", hold);
        expect(tracker.progress).toMatchObject({ offTrack: true, undo: ["F'", "R'"], hold });
        play(tracker, "F' R'", hold);
        expect(tracker.progress).toMatchObject({ offTrack: false, undo: [], hold });
        play(tracker, "F2 D B' R U2 L' F D2 B", hold);
        expect(tracker.progress.finished).toBe(true);
    });

    it("points at the cube's own face for the way back, in any hold", () => {
        for (const hold of HOLDS) {
            const tracker = new ScrambleTracker(SCRAMBLE);
            play(tracker, "R2 L U'", hold);
            expect(tracker.progress.back).toBeNull();
            play(tracker, "R F'", hold);
            for (const move of ["F", "R'"]) {
                const [own] = reported(move, hold);
                expect(tracker.progress.back).toEqual({ face: own[0], quarters: own.endsWith("'") ? -1 : 1 });
                tracker.turn(own);
            }
            expect(tracker.progress.back).toBeNull();
        }
    });

    it("notices a turn in the wrong direction but not half of a double turn", () => {
        const hold = findHold("D", "B");
        const tracker = new ScrambleTracker("R U L F' D2");
        play(tracker, "R U L F", hold);
        expect(tracker.progress).toMatchObject({ offTrack: true, undo: ["F'"] });
        play(tracker, "F'", hold);
        expect(tracker.progress).toMatchObject({ offTrack: false, undo: [] });
        play(tracker, "F' D", hold);
        expect(tracker.progress).toMatchObject({ offTrack: false, finished: false });
        play(tracker, "D", hold);
        expect(tracker.progress.finished).toBe(true);
    });

    it("recovers from a wrong second turn that looked like another hold", () => {
        const hold = findHold("U", "F");
        const tracker = new ScrambleTracker("R U F2 D");
        play(tracker, "R F", hold);
        expect(tracker.progress.hold).not.toBe(hold);
        play(tracker, "F' U F2", hold);
        expect(tracker.progress.hold).toBe(hold);
    });

    it("finds the hold when other turns came before the scramble", () => {
        const before = "R U R' U' F2 D L' B U2 R F' L2 D' B2 U L F R2 D B'";
        for (const hold of HOLDS) {
            const tracker = new ScrambleTracker(SCRAMBLE);
            play(tracker, before, findHold("U", "F"));
            play(tracker, "R2 L U' F2 D B' R", hold);
            expect(tracker.progress).toMatchObject({ hold, offTrack: false });
            play(tracker, "U2 L' F D2 B", hold);
            expect(tracker.progress.finished).toBe(true);
        }
    });

    it("switches hold when the scramble is started again another way up", () => {
        const tracker = new ScrambleTracker(SCRAMBLE);
        play(tracker, "R2 L U' F2 D", findHold("U", "F"));
        play(tracker, "R2 L U' F2 D B' R", findHold("D", "B"));
        expect(tracker.progress).toMatchObject({ hold: findHold("D", "B"), offTrack: false });
    });

    it("waits for three moves so a chance match does not change the view", () => {
        const tracker = new ScrambleTracker("R U F2 D");
        const hold = findHold("D", "B");
        expect(play(tracker, "R U", hold).some(Boolean)).toBe(false);
        expect(tracker.progress.hold).toBeNull();
        expect(play(tracker, "F2", hold).at(-1)).toEqual(true);
        expect(tracker.progress.hold).toBe(hold);
    });

    it("starts over on request", () => {
        const tracker = new ScrambleTracker(SCRAMBLE);
        play(tracker, "F D", findHold("U", "F"));
        tracker.restart();
        expect(tracker.progress).toMatchObject({ started: false, hold: null, offTrack: false });
        play(tracker, "R2 L U'", findHold("D", "B"));
        expect(tracker.progress.hold).toBe(findHold("D", "B"));
    });

    it("ignores turns after it is finished", () => {
        const tracker = new ScrambleTracker("R U");
        play(tracker, "R U", HOLDS[0]);
        expect(tracker.turn("F")).toEqual(false);
        expect(tracker.progress.finished).toBe(true);
    });

    it("marks half of a double turn, turned either way", () => {
        const hold = findHold("U", "F");
        const tracker = new ScrambleTracker("R U2 F", hold);
        play(tracker, "R U'", hold);
        expect(tracker.progress).toMatchObject({ done: [true, false, false], half: [false, true, false], undo: [] });
        play(tracker, "U'", hold);
        expect(tracker.progress).toMatchObject({ done: [true, true, false], half: [false, false, false] });
    });

    it("notices a wrong first turn when it knows the usual hold", () => {
        const hold = findHold("U", "F");
        const tracker = new ScrambleTracker(SCRAMBLE, hold);
        play(tracker, "F", hold);
        expect(tracker.progress).toMatchObject({ hold, offTrack: true, undo: ["F'"] });
        play(tracker, "F' R", hold);
        expect(tracker.progress).toMatchObject({ hold, offTrack: false, undo: [] });
    });

    it("gives up the usual hold after three turns that fit another one", () => {
        for (const hold of HOLDS) {
            const tracker = new ScrambleTracker(SCRAMBLE, findHold("U", "F"));
            play(tracker, "R2 L U'", hold);
            expect(tracker.progress).toMatchObject({ hold, offTrack: false });
            play(tracker, "F2 D B' R U2 L' F D2 B", hold);
            expect(tracker.progress).toMatchObject({ hold, finished: true });
            tracker.restart();
            expect(tracker.progress.hold).toBe(findHold("U", "F"));
        }
    });
});
