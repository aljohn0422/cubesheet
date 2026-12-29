import type { AlgCase, Stage } from "$lib/data/types";
import { turnTokens } from "$lib/cube/alg-steps";
import { invertAlg, paint } from "$lib/cube/cube-state";
import { SOLVED } from "$lib/cube/faces";

export const YELLOW_UP = "x2";

const LAST_LAYER_HIDDEN = paint("hidden");
const LAST_LAYER_YELLOW_EDGES = paint("yellow edges");
const LAST_LAYER_YELLOW = paint("yellow");

export const drawnFromCorner = (stage?: Stage) => stage === "f2l" || stage === "ls";

export function stageStickers(stage?: Stage): string {
    if (stage === "f2l") return LAST_LAYER_HIDDEN;
    if (stage === "ls") return LAST_LAYER_YELLOW_EDGES;
    return stage === "oll" ? LAST_LAYER_YELLOW : SOLVED;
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
        moves: turnTokens(alg).length,
        setup: `${YELLOW_UP} ${c.setup ?? invertAlg(alg)}`,
    });
    return { main: line(c.algDisplay ?? c.alg), alternatives: (c.alternatives ?? []).map(line) };
}
