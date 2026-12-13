import { beforeAll, describe, expect, it } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import type { KPattern, KPuzzle, KTransformation } from "cubing/kpuzzle";
import { CROSS_EDGES, PAIRS, type Pair } from "./pairs";
import {
    loadCrossSolver,
    loadXCrossSolver,
    solutionAlg,
    startAlg,
    type CrossSolution,
    type CrossSolutions,
    type XCross,
} from "./solver";

type Piece = ["EDGES" | "CORNERS", number];

const FACES = "UDRLFB";
const TURNS = [...FACES].flatMap((face) => [face, `${face}2`, `${face}'`]);
const ROTATIONS = ["", "y", "y'", "y2"];
const UNDO: Record<string, string> = { "": "", y: "y'", "y'": "y", y2: "y2" };
const FACE_COST: Record<string, number> = { U: 0, R: 0, L: 15, F: 35, D: 100, B: 200 };

const crossPieces: Piece[] = CROSS_EDGES.map((edge) => ["EDGES", edge]);
const pairPieces = (pair: Pair): Piece[] => [...crossPieces, ["CORNERS", pair.corner], ["EDGES", pair.edge]];

function random(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function scrambles(count: number, length: number, seed: number) {
    const next = random(seed);
    return Array.from({ length: count }, () => {
        const moves: string[] = [];
        while (moves.length < length) {
            const turn = TURNS[Math.floor(next() * TURNS.length)];
            if (moves.length && moves[moves.length - 1][0] === turn[0]) continue;
            moves.push(turn);
        }
        return moves.join(" ");
    });
}

const turnsOf = (solution: CrossSolution) => solution.moves.split(" ").filter(Boolean);
const cost = (solution: CrossSolution) =>
    turnsOf(solution).reduce((sum, turn) => sum + 100 + FACE_COST[turn[0]] + (turn[1] === "2" ? 65 : 0), 0);

let kpuzzle: KPuzzle;
let solve: (scramble: string) => CrossSolutions;
let solveXCross: (scramble: string) => XCross[];

beforeAll(async () => {
    kpuzzle = await cube3x3x3.kpuzzle();
    solve = await loadCrossSolver();
    solveXCross = await loadXCrossSolver();
}, 60_000);

function placed(pattern: KPattern, reference: KPattern, pieces: Piece[]) {
    return pieces.every(([orbit, piece]) => {
        const got = pattern.patternData[orbit];
        const want = reference.patternData[orbit];
        const at = got.pieces.indexOf(piece);
        const home = want.pieces.indexOf(piece);
        return at === home && got.orientation[at] === want.orientation[home];
    });
}

function solves(scramble: string, solution: CrossSolution, pieces: Piece[]) {
    const reached = kpuzzle.defaultPattern().applyAlg(`${startAlg(scramble)} ${solutionAlg(solution)}`);
    const reference = kpuzzle.defaultPattern().applyAlg(`z2 ${solution.rotation}`);
    return placed(reached, reference, pieces);
}

function heldAs(solution: CrossSolution, rotation: string): CrossSolution {
    const moves = turnsOf(solution).map((turn) => {
        const effect = kpuzzle.algToTransformation(`${solution.rotation} ${turn} ${UNDO[solution.rotation]}`);
        return TURNS.find((other) =>
            kpuzzle.algToTransformation(`${rotation} ${other} ${UNDO[rotation]}`).isIdentical(effect),
        )!;
    });
    return { rotation, moves: moves.join(" ") };
}

function allShortest(scramble: string, pieces: Piece[], limit: number) {
    const reference = kpuzzle.defaultPattern().applyAlg("z2");
    const turns: KTransformation[] = TURNS.map((turn) => kpuzzle.moveToTransformation(turn));
    const found: string[][] = [];
    const path: string[] = [];
    const search = (pattern: KPattern, left: number, lastFace: number) => {
        if (left === 0) {
            if (placed(pattern, reference, pieces)) found.push([...path]);
            return;
        }
        for (let t = 0; t < turns.length; t++) {
            const face = Math.floor(t / 3);
            if (face === lastFace) continue;
            path.push(TURNS[t]);
            search(pattern.applyTransformation(turns[t]), left - 1, face);
            path.pop();
        }
    };
    const start = kpuzzle.defaultPattern().applyAlg(`${scramble} z2`);
    for (let depth = 0; depth <= limit; depth++) {
        search(start, depth, -1);
        if (found.length) return { stm: depth, found };
    }
    throw new Error(`no solution within ${limit} moves for ${scramble}`);
}

function lowestCost(found: string[][]) {
    return Math.min(
        ...found.flatMap((moves) =>
            ROTATIONS.map((rotation) => cost(heldAs({ rotation: "", moves: moves.join(" ") }, rotation))),
        ),
    );
}

const LONG = [
    "R2 U2 L U2 R' B2 L D2 R B2 D2 R2 F L R B D2 R' D L",
    "F R' L' F' L' D F L2 D2 U' B' F2 R2 B' L R' U2 F D2 U2",
    ...scrambles(40, 25, 1),
];
const SHORT = scrambles(12, 4, 2);

describe("start position", () => {
    it("holds the cube yellow up, green front, before and after a scramble", () => {
        const held = (alg: string) => kpuzzle.defaultPattern().applyAlg(alg);
        expect(held(startAlg()).isIdentical(held("z2"))).toBe(true);
        expect(held(startAlg(LONG[0])).isIdentical(held(`${LONG[0]} z2`))).toBe(true);
    });
});

describe("cross solver", () => {
    it("needs no moves on a solved cube", () => {
        expect(solve("")).toEqual({ stm: 0, solutions: [{ rotation: "", moves: "" }] });
    });

    it.each(LONG)("every solution solves the cross at the stated length: %s", (scramble) => {
        const { stm, solutions } = solve(scramble);
        expect(stm).toBeGreaterThan(0);
        expect(stm).toBeLessThanOrEqual(8);
        for (const solution of solutions) {
            expect(ROTATIONS).toContain(solution.rotation);
            expect(turnsOf(solution)).toHaveLength(stm);
            expect(solves(scramble, solution, crossPieces)).toBe(true);
        }
    });

    it.each(SHORT)("finds the optimal length and puts the easiest optimal solution first: %s", (scramble) => {
        const { stm, solutions } = solve(scramble);
        const expected = allShortest(scramble, crossPieces, 4);
        expect(stm).toBe(expected.stm);
        expect(cost(solutions[0])).toBe(lowestCost(expected.found));
    });

    it.each(LONG)("lists at most five, easiest first: %s", (scramble) => {
        const { solutions } = solve(scramble);
        expect(solutions.length).toBeGreaterThanOrEqual(1);
        expect(solutions.length).toBeLessThanOrEqual(5);
        const costs = solutions.map(cost);
        expect(costs).toEqual([...costs].sort((a, b) => a - b));
    });

    it.each(LONG)("holds each solution with the cheapest y rotation: %s", (scramble) => {
        for (const solution of solve(scramble).solutions) {
            for (const rotation of ROTATIONS) {
                const other = heldAs(solution, rotation);
                expect(solves(scramble, other, crossPieces)).toBe(true);
                expect(cost(solution)).toBeLessThanOrEqual(cost(other));
            }
        }
    });

    it.each(LONG)("never repeats a face or lists two solutions with the same end state: %s", (scramble) => {
        const { solutions } = solve(scramble);
        for (const solution of solutions) {
            const turns = turnsOf(solution);
            turns.slice(1).forEach((turn, i) => expect(turn[0]).not.toBe(turns[i][0]));
        }
        const ends = solutions.map((s) =>
            kpuzzle.defaultPattern().applyAlg(`${startAlg(scramble)} ${solutionAlg(s)} ${UNDO[s.rotation]}`),
        );
        ends.forEach((end, i) => ends.slice(i + 1).forEach((other) => expect(end.isIdentical(other)).toBe(false)));
    });

    it("gives the same answer every time", () => {
        expect(solve(LONG[0])).toEqual(solve(LONG[0]));
    });
});

describe("xcross solver", () => {
    const SAMPLE = LONG.slice(0, 12);

    it.each(SAMPLE)("covers each pair once, sorted by length: %s", (scramble) => {
        const rows = solveXCross(scramble);
        expect(rows.map((row) => row.pair.edge).sort()).toEqual(PAIRS.map((pair) => pair.edge).sort());
        const lengths = rows.map((row) => row.stm);
        expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    });

    it.each(SAMPLE)("every row solves the cross and its pair at the stated length: %s", (scramble) => {
        const cross = solve(scramble).stm;
        for (const { pair, stm, solution } of solveXCross(scramble)) {
            expect(ROTATIONS).toContain(solution.rotation);
            expect(turnsOf(solution)).toHaveLength(stm);
            expect(stm).toBeGreaterThanOrEqual(cross);
            expect(solves(scramble, solution, pairPieces(pair))).toBe(true);
            for (const rotation of ROTATIONS) expect(cost(solution)).toBeLessThanOrEqual(cost(heldAs(solution, rotation)));
        }
    });

    it.each(SHORT.slice(0, 6))("finds the optimal length and the easiest optimal solution: %s", (scramble) => {
        for (const { pair, stm, solution } of solveXCross(scramble)) {
            const expected = allShortest(scramble, pairPieces(pair), 4);
            expect(stm).toBe(expected.stm);
            expect(cost(solution)).toBe(lowestCost(expected.found));
        }
    });
});
