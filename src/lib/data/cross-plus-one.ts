import { STICKER_COLORS } from "$lib/blindfold/cube";
import raw from "./cross-plus-one.json";

export interface CrossStep {
    moves: string;
    stm: number;
    label: string;
    pairs: { corner: number; edge: number }[];
    stage?: "f2l" | "oll" | "pll" | "auf";
}

export interface CrossExample {
    id: string;
    solver: string;
    time: string;
    date: string;
    comp: string;
    reconstructor: string;
    url: string;
    scramble: string;
    inspection: string;
    cross: CrossStep;
    f2l: CrossStep[];
    rest: CrossStep[];
}

export const crossExamples = (raw as { examples: CrossExample[] }).examples;

const ORANGE = { name: "橘", hex: STICKER_COLORS[1] };
const GREEN = { name: "綠", hex: STICKER_COLORS[2] };
const RED = { name: "紅", hex: STICKER_COLORS[3] };
const BLUE = { name: "藍", hex: STICKER_COLORS[4] };

const PAIR_COLORS: Record<number, { name: string; hex: string }[]> = {
    8: [GREEN, RED],
    9: [GREEN, ORANGE],
    10: [BLUE, RED],
    11: [BLUE, ORANGE],
};

export const pairColors = (pair: { edge: number }) => PAIR_COLORS[pair.edge];

export function crossMask(pairs: { corner: number; edge: number }[], lastLayer: "I" | "O" | "-" = "I") {
    const edges = new Set([0, 1, 2, 3, ...pairs.map((p) => p.edge)]);
    const corners = new Set(pairs.map((p) => p.corner));
    const row = (n: number, lit: Set<number>) =>
        Array.from({ length: n }, (_, i) => (lit.has(i) ? "-" : i >= 4 && i < 8 ? lastLayer : "I")).join("");
    return `EDGES:${row(12, edges)},CORNERS:${row(8, corners)},CENTERS:------`;
}
