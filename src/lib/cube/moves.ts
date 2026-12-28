import type { Face } from "./orientation";

export interface FaceTurn {
    face: Face;
    quarters: number;
}

export function parseMove(move: string): FaceTurn {
    return { face: move[0] as Face, quarters: move.endsWith("'") ? -1 : move.endsWith("2") ? 2 : 1 };
}

export function signedQuarters(quarters: number): number {
    const rest = ((quarters % 4) + 4) % 4;
    return rest === 3 ? -1 : rest;
}
