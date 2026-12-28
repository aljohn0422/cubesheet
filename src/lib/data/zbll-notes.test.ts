import { describe, expect, it } from "vitest";
import { algTokens } from "$lib/cube/alg-steps";
import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES } from "$lib/cube/orientation";
import { isCase } from "./util";
import { zbllSubsets } from "./zbll";
import { asInNote, edgesSeen, noteOf, RIGHT_SIDE, zbllNotes } from "./zbll-notes";

const AUFS = ["", "U", "U2", "U'"];
const LAST_TURNS = ["", ...FACES.flatMap((face) => [face, `${face}2`, `${face}'`])];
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

function solves(moves: string): boolean {
    const faces = stickersAfter(`x2 ${moves}`).map(FACE);
    return [0, 1, 2, 3, 4, 5].every((face) => new Set(faces.slice(face * 9, face * 9 + 9)).size === 1);
}

const turns = (alg: string) => algTokens(alg).filter((move) => !/^[xyz]/.test(move)).map((move) => move.replace("2'", "2"));
const opposite = (moves: string[]) =>
    moves.map((move) => (move.includes("2") ? move : move.endsWith("'") ? move.slice(0, -1) : `${move}'`));

const anyCase = (name: string) =>
    noteOf(name)!
        .note.rows.flatMap((row) => row.cases)
        .find((c) => c.name === name && !c.otherSide)!;

const sections = zbllSubsets.flatMap((subset) => subset.sections);

describe.each(Object.entries(zbllNotes))("the note for %s", (header, note) => {
    const listed = sections.find((section) => section.header === header)!.algorithms.filter(isCase);
    const cells = note.rows.flatMap((row) => row.cases);
    const cases = cells.filter((c) => !c.otherSide);
    const named = (name: string) => cases.find((c) => c.name === name)!;

    it("covers every case of the group once", () => {
        expect(cases.map((c) => c.name).sort()).toEqual(listed.map((c) => c.name).sort());
        expect(note.chains.flat().sort()).toEqual(cases.map((c) => c.name).sort());
    });

    it.each(cells.map((c) => [c.name, c] as const))("%s is the ZBLL case it names, and its algorithm solves it", (_, c) => {
        expect(shape(c.setup!)).toBe(shape(listed.find(({ name }) => name === c.name)!.setup!));
        expect(solves(`${c.setup} ${c.alg}`)).toBe(true);
    });

    it("puts its picture and its formula first on the cards below, and keeps the other formulas", () => {
        const cards = asInNote(sections.find((section) => section.header === header)!).algorithms.filter(isCase);
        expect(cards.map((c) => c.name)).toEqual(listed.map((c) => c.name));
        for (const [i, c] of cards.entries()) {
            const lines = [c.alg, ...c.alternatives!];
            const before = [listed[i].alg, ...(listed[i].alternatives ?? [])];
            expect([c.alg, c.setup]).toEqual([named(c.name).alg, named(c.name).setup]);
            const plain = (algs: string[]) => new Set(algs.map((alg) => turns(alg).join(" ")));
            expect(plain(lines)).toEqual(plain([named(c.name).alg, ...before]));
            expect(new Set(lines).size).toBe(lines.length);
            for (const alg of lines) expect(LAST_TURNS.some((last) => solves(`${c.setup} ${alg} ${last}`)), alg).toBe(true);
        }
    });

    it("shows every case from the same side", () => {
        const corners = RIGHT_SIDE.filter((facelet) => facelet !== 10);
        const seen = cells.map((c) => corners.map((facelet) => FACE(stickersAfter(`x2 ${c.setup}`)[facelet])).join(""));
        expect(new Set(seen).size).toBe(1);
    });

    it("shows a case again only from its other side, with the same moves", () => {
        const seenAs = (c: (typeof cells)[number]) => JSON.stringify(edgesSeen(c));
        expect(new Set(cells.map(seenAs)).size).toBe(12);
        for (const c of cells.filter((c) => c.otherSide)) {
            expect(turns(c.alg)).toEqual(turns(named(c.name).alg));
            expect(seenAs(c)).not.toBe(seenAs(named(c.name)));
        }
    });

    it("finds the row by the right edge and the case by the front edge", () => {
        for (const row of note.rows) {
            const edges = row.cases.map(edgesSeen);
            expect(edges.map(({ right }) => right)).toEqual(row.cases.map(() => row.right));
            expect(new Set(edges.map(({ front }) => front)).size).toBe(row.cases.length);
        }
    });

    const related = cases.flatMap((c) => (c.from ? [[`${c.name} ${c.from.relation} ${c.from.name}`, c, c.from] as const] : []));

    it.each(related)("%s, move by move", (_, c, from) => {
        const first = anyCase(from.name);
        const expected = {
            反手: opposite(turns(first.alg)),
            倒轉: turns(invertAlg(first.alg)),
            倒著唸: turns(first.alg).reverse(),
        };
        expect(turns(c.alg)).toEqual(expected[from.relation]);
    });

    it("leads every case back to one to memorise", () => {
        for (const c of cases) {
            const path = [c];
            while (path[0].from && path.length < 12) path.unshift(anyCase(path[0].from.name));
            expect(path[0].from, c.name).toBeUndefined();
        }
    });

    it("links every neighbour in a chain, unless both follow from another group", () => {
        for (const chain of note.chains) {
            const starts = chain.filter((name) => !chain.includes(named(name).from?.name ?? ""));
            const outside = starts.length === chain.length && starts.every((name) => named(name).from);
            if (outside) continue;
            expect(starts).toHaveLength(1);
            for (const [i, name] of chain.slice(1).entries()) {
                expect([named(name).from?.name === chain[i], named(chain[i]).from?.name === name]).toContain(true);
            }
        }
    });

    it("gives a chain the letter it has in the group it follows from", () => {
        for (const [i, chain] of note.chains.entries()) {
            for (const name of chain) {
                const from = named(name).from?.name;
                if (from) expect(noteOf(from)!.note.chains.findIndex((names) => names.includes(from)), name).toBe(i);
            }
        }
    });
});
