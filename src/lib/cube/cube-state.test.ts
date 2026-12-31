import { beforeAll, describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import type { KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { presentCase } from "$lib/case-presentation";
import { crossStickers, PAIRS } from "$lib/cross/pairs";
import { advancedF2lSections } from "$lib/data/advanced-f2l";
import { f2lSections } from "$lib/data/cfop-f2l";
import { ollSections } from "$lib/data/cfop-oll";
import { pllSections } from "$lib/data/cfop-pll";
import { crossExamples } from "$lib/data/cross-plus-one";
import { isCase } from "$lib/data/util";
import { zbllSubsets } from "$lib/data/zbll";
import { zblsSubsets } from "$lib/data/zbls";
import { PIECES } from "./cube-geometry";
import { algParts, HOME, invertAlg, stickersAfter, turnPieces } from "./cube-state";
import { FACE_NORMALS, FACES, rotate, type Face } from "./orientation";

const SLOTS = {
    EDGES: ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"],
    CORNERS: ["UFR", "URB", "UBL", "ULF", "DRF", "DFL", "DLB", "DBR"],
    CENTERS: ["U", "L", "F", "R", "B", "D"],
};

const faceletOf = (slot: string, side: string) => {
    const position = [...slot].map((face) => FACE_NORMALS[face as Face]).reduce((a, b) => a.map((n, i) => n + b[i]) as typeof a);
    return PIECES.find((piece) => piece.position.join() === position.join())!.facelets[FACES.indexOf(side as Face)]!;
};

let kpuzzle: KPuzzle;
beforeAll(async () => {
    kpuzzle = await cube3x3x3.kpuzzle();
});

function reference(alg: string): number[] {
    const { patternData } = kpuzzle.defaultPattern().applyAlg(alg);
    const state: number[] = [];
    for (const [orbit, slots] of Object.entries(SLOTS)) {
        const { pieces, orientation } = patternData[orbit];
        slots.forEach((slot, at) => {
            const piece = slots[pieces[at]];
            const twist = orbit === "CENTERS" ? 0 : orientation[at];
            [...slot].forEach((side, i) => {
                state[faceletOf(slot, side)] = faceletOf(piece, piece[(i + twist) % slot.length]);
            });
        });
    }
    return state;
}

const sections = [f2lSections, ollSections, pllSections, advancedF2lSections, ...[...zblsSubsets, ...zbllSubsets].map((subset) => subset.sections)].flat();
const lines = sections.flatMap((section) =>
    section.algorithms.filter(isCase).flatMap((c) => {
        const { main, alternatives } = presentCase(c);
        return [main, ...alternatives].map((line) => ({ name: `${section.header} ${c.name}`, ...line }));
    }),
);

describe("cube state", () => {
    it.each([..."URFDLBurfdlbMESxyz"].flatMap((move) => [move, `${move}'`, `${move}2`]))("%s turns the cube as cubing.js does", (move) => {
        expect(stickersAfter(`R U' F ${move}`)).toEqual(reference(`R U' F ${move}`));
    });

    it("draws and ends every line of every alg set as cubing.js does", () => {
        for (const { name, setup, alg } of lines) {
            expect(stickersAfter(setup), name).toEqual(reference(setup));
            expect(stickersAfter(`${setup} ${alg}`), `${name}: ${alg}`).toEqual(reference(`${setup} ${new Alg(alg)}`));
        }
    });

    it("plays every cross example as cubing.js does", () => {
        for (const { id, scramble, inspection, cross, f2l, rest } of crossExamples) {
            const alg = [scramble, inspection, ...[cross, ...f2l, ...rest].map((step) => step.moves)].join(" ");
            expect(stickersAfter(alg), id).toEqual(reference(alg));
        }
    });

    it("moves the pieces to where the stickers say", () => {
        const alg = "x2 R U' r2 M' F2 S y D";
        const state = stickersAfter(alg);
        const rotations = algParts(alg).reduce((all, part) => turnPieces(all, part), HOME);
        PIECES.forEach((piece, i) => {
            const at = PIECES.find(({ position }) => position.every((n, axis) => n === Math.round(rotate(rotations[i], piece.position)[axis])))!;
            const here = piece.facelets.filter((facelet) => facelet !== null).toSorted();
            expect(at.facelets.flatMap((facelet) => (facelet === null ? [] : [state[facelet]])).toSorted()).toEqual(here);
        });
    });

    it("undoes an alg with its inverse", () => {
        const alg = "(R U2 r') M2' U'2 x'";
        expect(stickersAfter(`${alg} ${invertAlg(alg)}`)).toEqual(stickersAfter(""));
    });
});

describe("cross stickers", () => {
    const shown = (stickers: string) => [...stickers].filter((face) => face !== "X").length;

    it("shows the cross and centres, and five more stickers for each pair", () => {
        expect(shown(crossStickers([]))).toBe(8 + 6);
        for (const pair of PAIRS) {
            const stickers = crossStickers([pair]);
            expect(shown(stickers)).toBe(14 + 5);
            for (const slot of [SLOTS.EDGES[pair.edge], SLOTS.CORNERS[pair.corner]]) {
                for (const side of slot) expect(stickers[faceletOf(slot, side)]).toBe(side);
            }
        }
    });

    it("shows the last layer as asked", () => {
        expect(shown(crossStickers([], "yellow"))).toBe(14 + 8);
        expect(shown(crossStickers(PAIRS, "shown"))).toBe(54);
    });
});
