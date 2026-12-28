import { describe, expect, it } from "vitest";
import { algTokens } from "$lib/cube/alg-steps";
import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES } from "$lib/cube/orientation";
import { isCase } from "./util";
import { zbllSubsets } from "./zbll";
import { edgesSeen, RIGHT_SIDE, zbllNotes } from "./zbll-notes";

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
    const cases = note.rows.flatMap((row) => row.cases);
    const named = (name: string) => cases.find((c) => c.name === name)!;

    it("covers every case of the group once", () => {
        expect(cases.map((c) => c.name).sort()).toEqual(listed.map((c) => c.name).sort());
        expect(note.chains.flat().sort()).toEqual(cases.map((c) => c.name).sort());
    });

    it.each(cases.map((c) => [c.name, c] as const))("%s is the ZBLL case it names, and its algorithm solves it", (_, c) => {
        expect(shape(c.setup!)).toBe(shape(listed.find(({ name }) => name === c.name)!.setup!));
        const solved = stickersAfter(`x2 ${c.setup} ${c.alg}`).map(FACE);
        for (let face = 0; face < 6; face++) expect(new Set(solved.slice(face * 9, face * 9 + 9)).size).toBe(1);
    });

    it("shows every case from the same side", () => {
        const corners = RIGHT_SIDE.filter((facelet) => facelet !== 10);
        const seen = cases.map((c) => corners.map((facelet) => FACE(stickersAfter(`x2 ${c.setup}`)[facelet])).join(""));
        expect(new Set(seen).size).toBe(1);
    });

    it("finds the row by the right edge and the case by the front edge", () => {
        for (const row of note.rows) {
            const edges = row.cases.map(edgesSeen);
            expect(edges.map(({ right }) => right)).toEqual(row.cases.map(() => row.right));
            expect(new Set(edges.map(({ front }) => front)).size).toBe(row.cases.length);
        }
    });

    const related = cases.flatMap((c) => (c.from ? [[`${c.name} ${c.from.relation} ${c.from.name}`, c, c.from] as const] : []));

    it.each(related)("%s, line by line and next to it in the chart", (_, c, from) => {
        const first = named(from.name);
        const lines = from.relation === "反手" ? first.lines.map((line) => opposite(turns(line))) : [...first.lines].reverse().map((line) => turns(invertAlg(line)));
        expect(c.lines.map(turns)).toEqual(lines);

        const place = (name: string) => {
            const row = note.rows.findIndex(({ cases }) => cases.some((other) => other.name === name));
            return [row, note.rows[row].cases.findIndex((other) => other.name === name)];
        };
        const [[row, column], [firstRow, firstColumn]] = [place(c.name), place(first.name)];
        expect([row - firstRow, column - firstColumn].map(Math.abs).sort()).toEqual([0, 1]);
    });

    it("links every neighbour in a chain", () => {
        for (const chain of note.chains) {
            expect(chain.filter((name) => !named(name).from)).toHaveLength(1);
            for (const [i, name] of chain.slice(1).entries()) {
                expect([named(name).from?.name === chain[i], named(chain[i]).from?.name === name]).toContain(true);
            }
        }
    });
});
