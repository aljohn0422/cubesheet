import { describe, expect, it } from "vitest";
import { algGroups, algTokens } from "$lib/cube/alg-steps";
import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES } from "$lib/cube/orientation";
import { EDGE_COLORS, edgesSeen, GUIDES, isSandwich, zbllNotes, type NoteCase } from "./zbll-notes";
import { isCase } from "./util";
import { zbllSubsets } from "./zbll";

const AUFS = ["", "U", "U2", "U'"];
const FACE = (sticker: number) => FACES[Math.floor(sticker / 9)];

function shape(setup: string): string {
    const looks = AUFS.flatMap((auf) =>
        ["", "y", "y2", "y'"].map((turn) => {
            const faces = stickersAfter(`x2 ${setup} ${auf} ${turn}`).map(FACE);
            const names = new Map([13, 22, 40, 49].map((centre, i) => [faces[centre], `${i}`]));
            return faces.map((face) => names.get(face) ?? face).join("");
        }),
    );
    return looks.sort()[0];
}

const turns = (alg: string) => algTokens(alg).filter((move) => !/^[xyz]/.test(move)).map((move) => move.replace("2'", "2"));
const opposite = (moves: string[]) =>
    moves.map((move) => (move.includes("2") ? move : move.endsWith("'") ? move.slice(0, -1) : `${move}'`));

const sections = zbllSubsets.flatMap((subset) => subset.sections);

describe.each(Object.entries(zbllNotes))("the note for %s", (header, note) => {
    const listed = sections.find((section) => section.header === header)!.algorithms.filter(isCase);
    const cases = note.families.flatMap((family) => family.cases);

    it("covers every case of the group once", () => {
        expect(cases.map((c) => c.zbll).sort()).toEqual(listed.map((c) => c.name).sort());
    });

    it.each(cases.map((c) => [c.name, c] as const))("%s is the ZBLL case it names, and its algorithm solves it", (_, c) => {
        expect(shape(c.setup!)).toBe(shape(listed.find(({ name }) => name === c.zbll)!.setup!));
        const solved = stickersAfter(`x2 ${c.setup} ${c.alg}`).map(FACE);
        for (let face = 0; face < 6; face++) expect(new Set(solved.slice(face * 9, face * 9 + 9)).size).toBe(1);
    });

    it("shows every case from the same side, told apart by two edges", () => {
        const corners = cases.map((c) => GUIDES.map((facelet) => FACE(stickersAfter(`x2 ${c.setup}`)[facelet])).join(""));
        expect(new Set(corners).size).toBe(1);
        const edges = cases.map((c) => edgesSeen(c));
        expect(new Set(edges.map(({ right, front }) => right + front)).size).toBe(cases.length);
        const known = EDGE_COLORS.map(({ face }) => face);
        for (const { right, front } of edges) expect(known).toEqual(expect.arrayContaining([right, front]));
    });

    const related = note.families.flatMap(({ cases: [first, ...rest] }) => rest.map((c) => [c.name, first, c] as const));

    it.each(related)("%s follows from the first algorithm of its family", (_, first: NoteCase, c: NoteCase) => {
        const back = turns(invertAlg(first.alg));
        const expected = { 倒轉: back, 反手: opposite(turns(first.alg)), 倒轉反手: opposite(back) }[c.relation!];
        expect(turns(c.alg)).toEqual(expected);
    });

    it("tints only turns of the bottom layer out and back", () => {
        for (const { moves } of cases.flatMap((c) => algGroups(c.alg)).filter(({ bracketed, moves }) => bracketed && isSandwich(moves.map(({ text }) => text)))) {
            const [out, , , , back] = moves.map(({ text }) => text);
            expect(moves).toHaveLength(5);
            expect(opposite([out])).toEqual([back]);
        }
    });
});
