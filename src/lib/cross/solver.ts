import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { CROSS_EDGES } from "./pairs";

const FACES = "UDRLFB";
const MOVES = [...FACES].flatMap((f) => [f, `${f}2`, `${f}'`]);
const SPOTS = 24;
const STATES = SPOTS ** 4;

export const MIN_CROSS_STM = 5;

export interface CrossSolutions {
    stm: number;
    moves: string[];
}

export function createCrossSolver(kpuzzle: KPuzzle) {
    const goal = kpuzzle.defaultPattern().applyAlg("z2");

    const spotMoves = MOVES.map((move) => {
        const { permutation, orientationDelta } = kpuzzle.moveToTransformation(move).transformationData.EDGES;
        const table = new Uint8Array(SPOTS);
        permutation.forEach((from, at) => {
            table[from * 2] = at * 2 + orientationDelta[at];
            table[from * 2 + 1] = at * 2 + (orientationDelta[at] ^ 1);
        });
        return table;
    });

    function apply(state: number, m: number) {
        const t = spotMoves[m];
        const d = state % SPOTS;
        let rest = (state - d) / SPOTS;
        const c = rest % SPOTS;
        rest = (rest - c) / SPOTS;
        const b = rest % SPOTS;
        const a = (rest - b) / SPOTS;
        return ((t[a] * SPOTS + t[b]) * SPOTS + t[c]) * SPOTS + t[d];
    }

    const crossState = (pattern: KPattern) => {
        const { pieces, orientation } = pattern.patternData.EDGES;
        return CROSS_EDGES.reduce((state, edge) => {
            const at = pieces.indexOf(edge);
            return state * SPOTS + at * 2 + orientation[at];
        }, 0);
    };

    const distance = new Uint8Array(STATES).fill(255);
    const queue = new Int32Array(STATES);
    const start = crossState(goal);
    distance[start] = 0;
    queue[0] = start;
    for (let head = 0, tail = 1; head < tail; head++) {
        const state = queue[head];
        const next = distance[state] + 1;
        for (let m = 0; m < MOVES.length; m++) {
            const to = apply(state, m);
            if (distance[to] !== 255) continue;
            distance[to] = next;
            queue[tail++] = to;
        }
    }

    function optimal(state: number) {
        const found: string[] = [];
        const path: string[] = [];
        const search = (s: number, left: number, last: number) => {
            if (left === 0) {
                found.push(path.join(" "));
                return;
            }
            for (let m = 0; m < MOVES.length; m++) {
                const face = Math.floor(m / 3);
                if (face >> 1 === last >> 1 && face <= last) continue;
                const next = apply(s, m);
                if (distance[next] !== left - 1) continue;
                path.push(MOVES[m]);
                search(next, left - 1, face);
                path.pop();
            }
        };
        search(state, distance[state], -1);
        return found;
    }

    return function solve(scramble: string): CrossSolutions {
        const state = crossState(kpuzzle.defaultPattern().applyAlg(scramble).applyAlg("z2"));
        return { stm: distance[state], moves: optimal(state) };
    };
}

export type CrossSolve = ReturnType<typeof createCrossSolver>;

let loading: Promise<CrossSolve> | undefined;

export function loadCrossSolver() {
    loading ??= import("cubing/puzzles")
        .then(async ({ cube3x3x3 }) => createCrossSolver(await cube3x3x3.kpuzzle()))
        .catch((error) => {
            loading = undefined;
            throw error;
        });
    return loading;
}
