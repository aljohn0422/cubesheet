import { paint, type LastLayer } from "$lib/cube/cube-state";
import { COLOR_NAMES, FACE_COLORS } from "$lib/cube/faces";
import { dot, FACE_NORMALS, type Face } from "$lib/cube/orientation";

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

const PAIR_SLOTS: Record<number, Face[]> = { 8: ["F", "R"], 9: ["F", "L"], 10: ["B", "R"], 11: ["B", "L"] };

export const pairColors = (pair: { edge: number }) =>
    PAIR_SLOTS[pair.edge].map((face) => ({ name: COLOR_NAMES[face], hex: FACE_COLORS[face] }));

export const pairName = (pair: { edge: number }) => pairColors(pair).map((c) => c.name).join("");

export function crossStickers(pairs: { edge: number }[], lastLayer: LastLayer = "hidden") {
    const slots = pairs.map(({ edge }) => PAIR_SLOTS[edge].map((side) => FACE_NORMALS[side]));
    return paint(lastLayer, ({ position }) => {
        const [x, y, z] = position;
        if (x === 0 || z === 0) return true;
        return y >= 0 && slots.some((slot) => slot.every((normal) => dot(normal, position) === 1));
    });
}
