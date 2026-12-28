import type { AlgCase } from "$lib/data/types";
import { invertAlg, isLastLayer, paint, stickersAfter } from "$lib/cube/cube-state";
import { PIECES } from "$lib/cube/cube-geometry";

const YELLOW_UP = "x2";

const LAST_LAYER_HIDDEN = paint((piece) => !isLastLayer(piece));
const LAST_LAYER_YELLOW = paint((piece, face) => !isLastLayer(piece) || face === "D");
const EVERYTHING = paint(() => true);

export function stageStickers(stage?: string): string {
    if (stage === "f2l") return LAST_LAYER_HIDDEN;
    return stage === "oll" ? LAST_LAYER_YELLOW : EVERYTHING;
}

const SOLVED = stickersAfter(YELLOW_UP);
const F2L_COLUMNS = [-1, 0, 1].flatMap((x) =>
    [-1, 0, 1].map((z) =>
        PIECES.filter(({ position }) => position[0] === x && position[2] === z && position[1] < 1).flatMap(({ facelets }) =>
            facelets.filter((facelet) => facelet !== null),
        ),
    ),
);

export function diagramColors(setup: string, stage?: string): string {
    const state = stickersAfter(setup);
    const stickers = stageStickers(stage);
    const colors = state.map((from) => stickers[from]);
    if (stage !== "f2l") return colors.join("");
    for (const column of F2L_COLUMNS) {
        if (!column.every((facelet) => state[facelet] === SOLVED[facelet])) continue;
        for (const facelet of column) colors[facelet] = colors[facelet].toLowerCase();
    }
    return colors.join("");
}

export interface CaseLine {
    alg: string;
    moves: number;
    setup: string;
}

export interface CasePresentation {
    main: CaseLine;
    alternatives: CaseLine[];
}

export function presentCase(c: Pick<AlgCase, "alg" | "algDisplay" | "alternatives" | "setup">): CasePresentation {
    const line = (alg: string): CaseLine => ({
        alg,
        moves: alg
            .replace(/[()]/g, "")
            .split(/\s+/)
            .filter((move) => move && !/^[xyz]/.test(move)).length,
        setup: `${YELLOW_UP} ${c.setup ?? invertAlg(alg)}`,
    });
    return { main: line(c.algDisplay ?? c.alg), alternatives: (c.alternatives ?? []).map(line) };
}
