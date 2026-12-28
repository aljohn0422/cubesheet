import { describe, expect, it } from "vitest";
import { FACES, findHold, HOLDS, type Hold } from "./orientation";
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
            expect(play(tracker, "U'", hold)).toEqual([{ confirmed: true }]);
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
        expect(play(tracker, "R", hold)).toEqual([{ confirmed: false }]);
        play(tracker, "F", hold);
        expect(tracker.progress).toMatchObject({ offTrack: true, undo: ["F'", "R'"], hold });
        play(tracker, "F' R'", hold);
        expect(tracker.progress).toMatchObject({ offTrack: false, undo: [], hold });
        play(tracker, "F2 D B' R U2 L' F D2 B", hold);
        expect(tracker.progress.finished).toBe(true);
    });

    it("notices a turn in the wrong direction but not half of a double turn", () => {
        const hold = findHold("D", "B");
        const tracker = new ScrambleTracker("R U F' D2");
        play(tracker, "R U F", hold);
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

    it("ignores turns after it is finished", () => {
        const tracker = new ScrambleTracker("R U");
        play(tracker, "R U", HOLDS[0]);
        expect(tracker.turn("F")).toEqual({ confirmed: false });
        expect(tracker.progress.finished).toBe(true);
    });
});
