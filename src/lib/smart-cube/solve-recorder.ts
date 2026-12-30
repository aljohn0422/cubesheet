import { PIECES } from "$lib/cube/cube-geometry";
import { turnStickers } from "$lib/cube/cube-state";
import { SOLVED } from "$lib/cube/faces";
import { FACES } from "$lib/cube/orientation";
import { STAGES } from "$lib/timer/stages";

const STICKERS = Array.from({ length: SOLVED.length }, (_, i) => i);
const F2L_DONE = STAGES.indexOf("f2l4");
const PAIRS = 4;

interface CrossFace {
    cross: number[];
    pairs: number[][];
    lastLayer: number[];
}

const faceletsOf = (piece: (typeof PIECES)[number]) => piece.facelets.filter((facelet) => facelet !== null);
const facesOf = (piece: (typeof PIECES)[number]) => FACES.flatMap((_, f) => (piece.facelets[f] === null ? [] : [f]));

const CROSS_FACES: CrossFace[] = FACES.map((_, face) => {
    const opposite = (face + 3) % FACES.length;
    const own = PIECES.filter((piece) => piece.facelets[face] !== null);
    const corners = own.filter((piece) => facesOf(piece).length === 3);
    return {
        cross: own.filter((piece) => facesOf(piece).length === 2).flatMap(faceletsOf),
        pairs: corners.map((corner) => {
            const sides = facesOf(corner).filter((f) => f !== face);
            const edge = PIECES.find((piece) => facesOf(piece).join() === sides.join())!;
            return [...faceletsOf(corner), ...faceletsOf(edge)];
        }),
        lastLayer: STICKERS.filter((facelet) => Math.floor(facelet / 9) === opposite),
    };
});

function stagesDone(facelets: string, { cross, pairs, lastLayer }: CrossFace): number {
    if (facelets === SOLVED) return STAGES.length;
    const home = (facelet: number) => facelets[facelet] === SOLVED[facelet];
    if (!cross.every(home)) return 0;
    const solvedPairs = pairs.filter((pair) => pair.every(home)).length;
    return 1 + solvedPairs + (solvedPairs === PAIRS && lastLayer.every(home) ? 1 : 0);
}

interface Moment {
    at: number;
    facelets: string;
}

function stageEnds(moments: Moment[], face: CrossFace): number[] {
    const ends: number[] = [];
    for (const { at, facelets } of moments) {
        const done = stagesDone(facelets, face);
        while (ends.length < done) ends.push(at);
    }
    return ends;
}

function isAhead(a: number[], b: number[]): boolean {
    for (let stage = F2L_DONE; stage >= 0; stage--) {
        const [endA, endB] = [a[stage] ?? Infinity, b[stage] ?? Infinity];
        if (endA !== endB) return endA < endB;
    }
    return false;
}

export function afterMoves(facelets: string, moves: readonly string[]): string {
    const from = moves.reduce(turnStickers, STICKERS);
    return from.map((facelet) => facelets[facelet]).join("");
}

export class SolveRecorder {
    #start = 0;
    #moments: Moment[] = [];

    start(at: number, facelets: string | null) {
        this.#start = at;
        this.#moments = facelets === null || facelets === SOLVED ? [] : [{ at, facelets }];
    }

    forget() {
        this.#moments = [];
    }

    turn(at: number, before: string, moves: readonly string[], after: string) {
        if (this.#moments.length === 0) return;
        moves.slice(0, -1).forEach((_, i) => this.#moments.push({ at, facelets: afterMoves(before, moves.slice(0, i + 1)) }));
        this.#moments.push({ at, facelets: after });
    }

    stages(timeMs: number): number[] | null {
        const best = CROSS_FACES.map((face) => stageEnds(this.#moments, face)).reduce((a, b) => (isAhead(b, a) ? b : a));
        if (best.length === 0) return null;
        return best.map((at) => Math.min(timeMs, Math.max(0, Math.round(at - this.#start))));
    }
}
