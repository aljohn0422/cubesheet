import { describe, expect, it } from "vitest";
import { algGroups, readToken } from "./alg-steps";

const shown = (alg: string) =>
    algGroups(alg).map(({ moves, bracketed }) => {
        const text = moves.map((move) => move.text).join(" ");
        return bracketed ? `(${text})` : text;
    });

describe("algGroups", () => {
    it("keeps brackets together, and the loose moves between them", () => {
        expect(shown("y U' (L' U L) (R U) y' x")).toEqual(["y U'", "(L' U L)", "(R U)", "y' x"]);
        expect(shown("(R) U ( F R )")).toEqual(["(R)", "U", "(F R)"]);
    });

    it("numbers the moves through the whole alg", () => {
        expect(algGroups("F (R U) R'").flatMap(({ moves }) => moves.map(({ index }) => index))).toEqual([0, 1, 2, 3]);
    });
});

describe("readToken", () => {
    it("turns a half turn the way it is written", () => {
        expect(["U2", "U2'", "U'2", "U", "U'", "U3", "Rw2'"].map((token) => readToken(token).quarters)).toEqual([2, -2, -2, 1, -1, -1, -2]);
    });

    it("refuses what is not a move", () => {
        for (const token of ["U'2'", "U''", "A"]) expect(() => readToken(token)).toThrow();
    });
});
