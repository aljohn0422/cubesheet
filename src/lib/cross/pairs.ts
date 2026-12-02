import { STICKER_COLORS } from "$lib/blindfold/cube";

export interface Pair {
    corner: number;
    edge: number;
}

export const CROSS_EDGES = [0, 1, 2, 3];

export const PAIRS: Pair[] = [
    { corner: 0, edge: 8 },
    { corner: 3, edge: 9 },
    { corner: 1, edge: 10 },
    { corner: 2, edge: 11 },
];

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

export const pairName = (pair: { edge: number }) => pairColors(pair).map((c) => c.name).join("");

export function crossMask(pairs: Pair[], lastLayer: "I" | "O" | "-" = "I") {
    const edges = new Set([...CROSS_EDGES, ...pairs.map((p) => p.edge)]);
    const corners = new Set(pairs.map((p) => p.corner));
    const row = (n: number, lit: Set<number>) =>
        Array.from({ length: n }, (_, i) => (lit.has(i) ? "-" : i >= 4 && i < 8 ? lastLayer : "I")).join("");
    return `EDGES:${row(12, edges)},CORNERS:${row(8, corners)},CENTERS:------`;
}
