import { cube3x3x3 } from "cubing/puzzles";
import type { KPattern } from "cubing/kpuzzle";
import { describe, expect, it } from "vitest";
import { presentCase } from "$lib/case-presentation";
import { advancedF2lSections } from "$lib/data/advanced-f2l";
import { f2lCases } from "$lib/data/cfop-f2l";
import { ollSections } from "$lib/data/cfop-oll";
import { pllSections } from "$lib/data/cfop-pll";
import { isCase } from "$lib/data/util";
import { zbllSubsets } from "$lib/data/zbll";
import { zblsSubsets } from "$lib/data/zbls";
import { AlgPractice } from "./alg-practice";
import { algSteps, moveWords } from "$lib/cube/alg-steps";
import { findHold, IDENTITY } from "$lib/cube/orientation";

const cases = [
    ...f2lCases,
    ...[...ollSections, ...pllSections, ...advancedF2lSections, ...[...zblsSubsets, ...zbllSubsets].flatMap((s) => s.sections)].flatMap((s) =>
        s.algorithms.filter(isCase),
    ),
];
const lines = [
    ...new Set(
        cases.flatMap((c) => {
            const { main, alternatives } = presentCase(c);
            return [main, ...alternatives].map((line) => line.alg);
        }),
    ),
];

const turnsOf = (alg: string, hold = IDENTITY) =>
    algSteps(alg, hold).flatMap((step) =>
        [...step.needs].flatMap(([face, quarters]) =>
            Array.from({ length: Math.abs(quarters) }, () => face + (quarters < 0 ? "'" : "")),
        ),
    );

const follow = (practice: AlgPractice, moves: string) => moves.split(" ").map((move) => practice.turn(move));
const yellowBlue = findHold("D", "B").quat;

describe("every algorithm on the site", () => {
    it("turns into the face turns that have the same effect", async () => {
        const solved = (await cube3x3x3.kpuzzle()).defaultPattern();
        const rotations = ["", "x", "x2", "x'", "z", "z'"].flatMap((a) => ["", "y", "y2", "y'"].map((b) => `${a} ${b}`));
        const same = (a: KPattern, b: KPattern) => rotations.some((r) => a.applyAlg(r).isIdentical(b));
        const bad = lines.filter(
            (alg) => !same(solved.applyAlg(alg.replace(/[()]/g, " ")), solved.applyAlg(turnsOf(alg).join(" "))),
        );
        expect(lines.length).toBeGreaterThan(1000);
        expect(bad).toEqual([]);
    });

    it("is finished without a mistake when it is done right", () => {
        const bad = lines.filter((alg) => {
            const practice = new AlgPractice(alg);
            const results = turnsOf(alg, yellowBlue).map((move) => practice.turn(move));
            return results.at(-1) !== "finished" || results.slice(0, -1).some((r) => r !== "right");
        });
        expect(bad).toEqual([]);
    });
});

describe("practice, yellow up and blue in front", () => {
    it("reports a wrong turn at once and goes on after it is undone", () => {
        const practice = new AlgPractice("R U R' U'");
        expect(follow(practice, "R D")).toEqual(["right", "right"]);
        expect(practice.turn("F")).toBe("wrong");
        expect(practice.undo).toEqual([{ face: "F", quarters: -1 }]);
        expect(practice.turn("L")).toBe("wrong");
        expect(practice.undo.map((t) => t.face)).toEqual(["L", "F"]);
        expect(follow(practice, "L' F'")).toEqual(["undone", "undone"]);
        expect(follow(practice, "R' D'")).toEqual(["right", "finished"]);
    });

    it("tells the wrong way round from the wrong side", () => {
        expect(new AlgPractice("R U R'").turn("R'")).toBe("reversed");
        expect(new AlgPractice("R U R'").turn("D")).toBe("wrong");
    });

    it("takes a half turn either way, and back again", () => {
        for (const moves of ["R R", "R' R'", "R2"]) expect(follow(new AlgPractice("R2 U"), moves).at(-1)).toBe("right");
        const practice = new AlgPractice("R2 U");
        expect(follow(practice, "R R' R' R' D")).toEqual(["right", "back", "right", "right", "finished"]);
    });

    it("does not warn about wavering on the last turn", () => {
        const practice = new AlgPractice("R U R'");
        expect(follow(practice, "R R' R D R'")).toEqual(["right", "back", "undone", "right", "finished"]);
    });

    it("hears each turn back from a double mistake as undoing", () => {
        const practice = new AlgPractice("U R");
        expect(follow(practice, "F F F' F' D R")).toEqual(["wrong", "wrong", "undone", "undone", "right", "finished"]);
    });

    it("warns about a mistake made after wavering", () => {
        const practice = new AlgPractice("R U R'");
        expect(follow(practice, "R R' F F' R D R'")).toEqual(["right", "back", "wrong", "undone", "undone", "right", "finished"]);
    });

    it("sounds a mistake once, however many turns it takes to get back", () => {
        const practice = new AlgPractice("R U R' U'");
        const hear = (moves: string) => moves.split(" ").map((move) => practice.receive([move], false).heard);
        expect(hear("R F L B B' L' F'")).toEqual(["right", "wrong", null, null, null, null, "right"]);
        expect(hear("F F'")).toEqual(["wrong", "right"]);
        expect(hear("D' D")).toEqual(["wrong", "right"]);
        expect(hear("D R' D'")).toEqual(["right", "right", "finished"]);
    });

    it("sounds a wrong slice once, and a mistake made after wavering", () => {
        const slice = new AlgPractice("U R");
        expect(slice.receive(["F", "B'"], false).heard).toBe("wrong");
        const wavering = new AlgPractice("R U R'");
        expect(["R", "R'", "F"].map((move) => wavering.receive([move], false).heard)).toEqual(["right", null, "wrong"]);
    });

    it("warns about turning too far", () => {
        expect(follow(new AlgPractice("R U R'"), "R R")).toEqual(["right", "wrong"]);
    });

    it("takes the two sides of a slice, or of two opposite faces, in any order", () => {
        for (const moves of ["R L' D", "L' R D"]) expect(follow(new AlgPractice("M U2"), moves)[1]).toBe("right");
        for (const moves of ["D' U", "U D'"]) expect(follow(new AlgPractice("U' D"), moves)).toEqual(["right", "finished"]);
    });

    it("keeps asking for the slice when only half of it is done", () => {
        const practice = new AlgPractice("M2 U");
        expect(follow(practice, "R L'")).toEqual(["right", "right"]);
        expect(practice.left).toBeNull();
        expect(practice.demonstration.map((part) => part.axis.map(Math.round))).toEqual([[1, 0, 0], [-1, 0, 0]]);
        expect(follow(practice, "L' R U")).toEqual(["right", "right", "finished"]);
    });
});

describe("words", () => {
    it("say which way a layer goes", () => {
        expect([moveWords("R", 1), moveWords("U", -1), moveWords("r", 1), moveWords("M", 2), moveWords("y", 1)]).toEqual([
            "右邊往上",
            "上面往右",
            "右邊兩層往上",
            "左右中間那排轉兩下",
            "整顆往左轉",
        ]);
    });
});

describe("a half turn written backwards", () => {
    it("is shown backwards, and counts whichever way the hand turns", () => {
        const practice = new AlgPractice("U2' R");
        expect(practice.demonstration.map(({ quarters }) => quarters)).toEqual([2]);
        expect(follow(practice, "D' D' R")).toEqual(["right", "right", "finished"]);
        expect(follow(practice, "D D R")).toEqual(["right", "right", "finished"]);
    });
});
