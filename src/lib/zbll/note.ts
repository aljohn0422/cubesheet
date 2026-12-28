import { YELLOW_UP } from "$lib/case-presentation";
import { turnTokens } from "$lib/cube/alg-steps";
import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES, type Face } from "$lib/cube/orientation";
import type { AlgCase, AlgSection } from "$lib/data/types";
import { isCase } from "$lib/data/util";

export type Relation = "倒轉" | "反手" | "倒序";

export interface NoteCase extends AlgCase {
    setup: string;
    from?: { name: string; relation: Relation };
    otherSide?: boolean;
}

export interface NoteRow {
    says: string;
    cases: NoteCase[];
}

export interface GroupNote {
    rows: NoteRow[];
    chains: string[][];
}

const RIGHT_CORNER = 9;
export const RIGHT_EDGE = 10;
const RIGHT_FAR_CORNER = 11;
const FRONT_CORNER = 18;
const RIGHT_CORNER_COLOR: Face = "L";
const LONGEST_CHAIN = 12;

export const RIGHT_SIDE = [RIGHT_CORNER, RIGHT_EDGE, RIGHT_FAR_CORNER, FRONT_CORNER];
export const LAST_TURNS = ["", ...FACES.flatMap((face) => [face, `${face}2`, `${face}'`])];

export const colorsAfter = (setup: string): Face[] =>
    stickersAfter(`${YELLOW_UP} ${setup}`).map((sticker) => FACES[Math.floor(sticker / 9)]);

const HOLDS = ["", "y", "y2", "y'"].map((turn) => ({ turn, colors: colorsAfter(turn), stickers: stickersAfter(turn) }));

function sameColors(setup: string): string {
    const corner = stickersAfter(setup)[RIGHT_CORNER];
    const { turn } = HOLDS.find(({ colors }) => colors[corner] === RIGHT_CORNER_COLOR) ?? HOLDS[0];
    return `${turn} ${setup}`.trim();
}

export const noteCase = (name: string, alg: string, from?: NoteCase["from"]): NoteCase => ({
    name,
    alg,
    from,
    setup: sameColors(invertAlg(alg)),
});

export const otherSide = (name: string, alg: string): NoteCase => ({ ...noteCase(name, alg), otherSide: true });

export const casesOf = (note: GroupNote) => note.rows.flatMap((row) => row.cases).filter((c) => !c.otherSide);

export const turnsOf = (alg: string) => turnTokens(alg).map((move) => move.replace("2'", "2"));

function lookOf(colors: Face[]): string {
    const centres = FACES.map((_, face) => colors[face * 9 + 4]);
    return colors.map((color) => centres.indexOf(color)).join("");
}

const ONE_TURN_FROM_SOLVED = new Set(LAST_TURNS.map((turn) => lookOf(colorsAfter(turn))));

function fromStart(start: Face[], alg: string): string {
    const bare = alg.replace(/^y[2']? /, "");
    const moves = stickersAfter(bare);
    const hold = HOLDS.find(({ stickers }) => ONE_TURN_FROM_SOLVED.has(lookOf(moves.map((from) => start[stickers[from]]))));
    return hold ? `${hold.turn} ${bare}`.trim() : alg;
}

export function asInNote(section: AlgSection, note: GroupNote | undefined): AlgSection {
    if (!note) return section;
    const noted = new Map(casesOf(note).map((c) => [c.name, c]));
    const algorithms = section.algorithms.map((c) => {
        const same = isCase(c) && noted.get(c.name);
        if (!same) return c;
        const { alg, setup } = same;
        const start = colorsAfter(setup);
        const main = turnsOf(alg).join(" ");
        const others = [c.alg, ...(c.alternatives ?? [])].filter((other) => turnsOf(other).join(" ") !== main);
        return { ...c, alg, setup, alternatives: [...new Set(others.map((other) => fromStart(start, other)))] };
    });
    return { ...section, algorithms };
}

function relationOf(c: NoteCase, other: NoteCase | undefined): Relation | undefined {
    if (!other || c.otherSide || other.otherSide) return undefined;
    if (other.from?.name === c.name) return other.from.relation;
    return c.from?.name === other.name ? c.from.relation : undefined;
}

export function placeOf(note: GroupNote, row: number, column: number) {
    const cell = (r: number, k: number): NoteCase | undefined => note.rows[r]?.cases[k];
    const c = note.rows[row].cases[column];
    const index = note.chains.findIndex((names) => names.includes(c.name));
    const chain = note.chains[index];
    const step = c.otherSide ? chain.length : chain.indexOf(c.name);
    const [right, below] = [cell(row, column + 1), cell(row + 1, column)];
    const around = [cell(row, column - 1), right, cell(row - 1, column), below];
    const besideSource = around.some((other) => other && !other.otherSide && other.name === c.from?.name);
    return {
        letter: String.fromCharCode(65 + index),
        memorise: !c.from && !c.otherSide,
        order: LONGEST_CHAIN * index + step,
        opens: index > 0 && step === 0,
        from: besideSource ? undefined : c.from,
        inGroup: chain.includes(c.from?.name ?? ""),
        next: relationOf(c, casesOf(note).find(({ name }) => name === chain[step + 1])),
        right: relationOf(c, right),
        below: relationOf(c, below),
    };
}
