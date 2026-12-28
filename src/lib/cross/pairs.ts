import { isLastLayer, paint } from "$lib/cube/cube-state";
import { dot, FACE_NORMALS, type Face } from "$lib/cube/orientation";
import { CUBE_COLORS } from "$lib/cube-colors";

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

const ORANGE = { name: "橘", hex: CUBE_COLORS.orange };
const GREEN = { name: "綠", hex: CUBE_COLORS.green };
const RED = { name: "紅", hex: CUBE_COLORS.red };
const BLUE = { name: "藍", hex: CUBE_COLORS.blue };

const PAIR_COLORS: Record<number, { name: string; hex: string }[]> = {
    8: [GREEN, RED],
    9: [GREEN, ORANGE],
    10: [BLUE, RED],
    11: [BLUE, ORANGE],
};

export const pairColors = (pair: { edge: number }) => PAIR_COLORS[pair.edge];

export const pairName = (pair: { edge: number }) => pairColors(pair).map((c) => c.name).join("");

const PAIR_SLOTS: Record<number, Face[]> = { 8: ["F", "R"], 9: ["F", "L"], 10: ["B", "R"], 11: ["B", "L"] };

export type LastLayer = "hidden" | "yellow" | "shown";

export function crossStickers(pairs: { edge: number }[], lastLayer: LastLayer = "hidden") {
    const slots = pairs.map(({ edge }) => PAIR_SLOTS[edge].map((side) => FACE_NORMALS[side]));
    return paint((piece, face) => {
        if (isLastLayer(piece)) return lastLayer === "shown" || (lastLayer === "yellow" && face === "D");
        const [x, y, z] = piece.position;
        if (x === 0 || z === 0) return true;
        return y >= 0 && slots.some((slot) => slot.every((normal) => dot(normal, piece.position) === 1));
    });
}
