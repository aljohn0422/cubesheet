import type { AlgCase } from "$lib/data/types";
import { invertAlg, isLastLayer, paint } from "$lib/cube/cube-state";

const YELLOW_UP = "x2";

const LAST_LAYER_HIDDEN = paint((piece) => !isLastLayer(piece));
const LAST_LAYER_YELLOW = paint((piece, face) => !isLastLayer(piece) || face === "D");
const EVERYTHING = paint(() => true);

export function stageStickers(stage?: string): string {
    if (stage === "f2l") return LAST_LAYER_HIDDEN;
    return stage === "oll" ? LAST_LAYER_YELLOW : EVERYTHING;
}

export interface CaseLine {
    alg: string;
    chunks: string[];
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
        chunks: alg.match(/\([^)]*\)|\S+/g) ?? [],
        moves: alg
            .replace(/[()]/g, "")
            .split(/\s+/)
            .filter((move) => move && !/^[xyz]/.test(move)).length,
        setup: `${YELLOW_UP} ${c.setup ?? invertAlg(alg)}`,
    });
    return { main: line(c.algDisplay ?? c.alg), alternatives: (c.alternatives ?? []).map(line) };
}
