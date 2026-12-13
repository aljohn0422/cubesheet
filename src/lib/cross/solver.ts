import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { CROSS_EDGES, PAIRS, type Pair } from "./pairs";

const FACES = "UDRLFB";
const MOVES = [...FACES].flatMap((f) => [f, `${f}2`, `${f}'`]);
const SPOTS = 24;
const STATES = SPOTS ** 4;
const ORIENTATIONS = { EDGES: 2, CORNERS: 3 } as const;

const HOLD = "z2";
export const MIN_CROSS_STM = 5;
const MAX_SOLUTIONS = 5;

const ROTATIONS = [
    ["", ""],
    ["y", "y'"],
    ["y'", "y"],
    ["y2", "y2"],
];
const MOVE_COST = 100;
const FACE_COST: Record<string, number> = { U: 0, R: 0, L: 15, F: 35, D: 100, B: 200 };
const HALF_TURN_COST = 65;

type Orbit = keyof typeof ORIENTATIONS;
type Piece = [Orbit, number];

interface Table {
    distance: Uint8Array;
    of: number[];
}

export interface CrossSolution {
    rotation: string;
    moves: string;
}

export interface XCross {
    pair: Pair;
    stm: number;
    solution: CrossSolution;
}

export interface CrossSolutions {
    stm: number;
    solutions: CrossSolution[];
}

export const startAlg = (scramble = "") => (scramble ? `${scramble} ${HOLD}` : HOLD);

export const solutionAlg = ({ rotation, moves }: CrossSolution) => (rotation ? `${rotation} ${moves}` : moves);

const cost = (moves: string[]) =>
    moves.reduce((sum, move) => sum + MOVE_COST + FACE_COST[move[0]] + (move[1] === "2" ? HALF_TURN_COST : 0), 0);

const index = (spots: number[], of: number[]) => of.reduce((state, i) => state * SPOTS + spots[i], 0);

function createSearch(kpuzzle: KPuzzle) {
    const hold = (scramble: string) => kpuzzle.defaultPattern().applyAlg(startAlg(scramble));
    const goal = hold("");

    const spotTables = (orbit: Orbit) =>
        MOVES.map((move) => {
            const twists = ORIENTATIONS[orbit];
            const { permutation, orientationDelta } = kpuzzle.moveToTransformation(move).transformationData[orbit];
            const table = new Uint8Array(SPOTS);
            permutation.forEach((from, at) => {
                for (let o = 0; o < twists; o++) table[from * twists + o] = at * twists + ((o + orientationDelta[at]) % twists);
            });
            return table;
        });
    const spotMoves = { EDGES: spotTables("EDGES"), CORNERS: spotTables("CORNERS") };

    const spot = (pattern: KPattern, [orbit, piece]: Piece) => {
        const { pieces, orientation } = pattern.patternData[orbit];
        const at = pieces.indexOf(piece);
        return at * ORIENTATIONS[orbit] + orientation[at];
    };

    function distances(pieces: Piece[]) {
        const moves = pieces.map(([orbit]) => spotMoves[orbit]);
        const distance = new Uint8Array(STATES).fill(255);
        const queue = new Int32Array(STATES);
        const at = [0, 0, 0, 0];
        queue[0] = index(
            pieces.map((piece) => spot(goal, piece)),
            [0, 1, 2, 3],
        );
        distance[queue[0]] = 0;
        for (let head = 0, tail = 1; head < tail; head++) {
            const state = queue[head];
            const next = distance[state] + 1;
            for (let i = 3, rest = state; i >= 0; i--, rest = Math.floor(rest / SPOTS)) at[i] = rest % SPOTS;
            for (let m = 0; m < MOVES.length; m++) {
                const to =
                    ((moves[0][m][at[0]] * SPOTS + moves[1][m][at[1]]) * SPOTS + moves[2][m][at[2]]) * SPOTS +
                    moves[3][m][at[3]];
                if (distance[to] !== 255) continue;
                distance[to] = next;
                queue[tail++] = to;
            }
        }
        return distance;
    }

    const crossPieces = CROSS_EDGES.map((edge): Piece => ["EDGES", edge]);
    const cross: Table = { distance: distances(crossPieces), of: [0, 1, 2, 3] };

    function optimal(held: KPattern, pieces: Piece[], tables: Table[]) {
        const moves = pieces.map(([orbit]) => spotMoves[orbit]);
        const estimate = (spots: number[]) => Math.max(...tables.map(({ distance, of }) => distance[index(spots, of)]));
        const found: string[][] = [];
        const path: string[] = [];
        const search = (spots: number[], left: number, last: number) => {
            if (estimate(spots) > left) return;
            if (left === 0) {
                found.push([...path]);
                return;
            }
            for (let m = 0; m < MOVES.length; m++) {
                const face = Math.floor(m / 3);
                if (face >> 1 === last >> 1 && face <= last) continue;
                path.push(MOVES[m]);
                search(
                    spots.map((s, i) => moves[i][m][s]),
                    left - 1,
                    face,
                );
                path.pop();
            }
        };
        const start = pieces.map((piece) => spot(held, piece));
        for (let stm = estimate(start); ; stm++) {
            search(start, stm, -1);
            if (found.length) return { stm, found };
        }
    }

    const relabel = ROTATIONS.map(([rotation, inverse]) =>
        Object.fromEntries(
            [...FACES].map((face) => {
                const seen = kpuzzle.algToTransformation(`${inverse} ${face} ${rotation}`);
                return [face, [...FACES].find((to) => kpuzzle.moveToTransformation(to).isIdentical(seen))!];
            }),
        ),
    );

    function easiest(moves: string[]): CrossSolution & { cost: number } {
        return ROTATIONS.map(([rotation], r) => {
            const turned = moves.map((move) => relabel[r][move[0]] + move.slice(1));
            return { rotation, moves: turned.join(" "), cost: cost(turned) };
        }).reduce((best, option) => (option.cost < best.cost ? option : best));
    }

    function ranked(held: KPattern, found: string[][]) {
        const picked: { solution: CrossSolution; result: KPattern }[] = [];
        const options = found.map((moves) => ({ ...easiest(moves), result: () => held.applyAlg(moves.join(" ")) }));
        for (const { rotation, moves, result } of options.sort((a, b) => a.cost - b.cost)) {
            const reached = result();
            if (picked.some((p) => p.result.isIdentical(reached))) continue;
            picked.push({ solution: { rotation, moves }, result: reached });
            if (picked.length === MAX_SOLUTIONS) break;
        }
        return picked.map((p) => p.solution);
    }

    function solve(scramble: string): CrossSolutions {
        const held = hold(scramble);
        const { stm, found } = optimal(held, crossPieces, [cross]);
        return { stm, solutions: ranked(held, found) };
    }

    async function xcross() {
        const slots: { pair: Pair; pieces: Piece[]; tables: Table[] }[] = [];
        for (const pair of PAIRS) {
            const pieces: Piece[] = [...crossPieces, ["CORNERS", pair.corner], ["EDGES", pair.edge]];
            const tables = [cross];
            for (const of of [
                [4, 5, 0, 1],
                [4, 5, 2, 3],
            ]) {
                await new Promise((resolve) => setTimeout(resolve));
                tables.push({ distance: distances(of.map((i) => pieces[i])), of });
            }
            slots.push({ pair, pieces, tables });
        }
        return (scramble: string): XCross[] => {
            const held = hold(scramble);
            return slots
                .map(({ pair, pieces, tables }) => {
                    const { stm, found } = optimal(held, pieces, tables);
                    const { rotation, moves } = found.map(easiest).reduce((best, option) => (option.cost < best.cost ? option : best));
                    return { pair, stm, solution: { rotation, moves } };
                })
                .sort((a, b) => a.stm - b.stm);
        };
    }

    return { solve, xcross };
}

const retrying = <T>(load: () => Promise<T>) => {
    let loading: Promise<T> | undefined;
    return () =>
        (loading ??= load().catch((error) => {
            loading = undefined;
            throw error;
        }));
};

const loadSearch = retrying(() =>
    import("cubing/puzzles").then(async ({ cube3x3x3 }) => createSearch(await cube3x3x3.kpuzzle())),
);

export const loadCrossSolver = () => loadSearch().then((search) => search.solve);

export const loadXCrossSolver = retrying(() => loadSearch().then((search) => search.xcross()));
