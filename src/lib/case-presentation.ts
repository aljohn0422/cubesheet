import { Alg } from "cubing/alg";
import type { AlgCase } from "$lib/data/types";

const YELLOW_UP = "x2";

const PLAYER_MASKS: Record<string, string> = {
    f2l: "EDGES:----IIII----,CORNERS:----IIII,CENTERS:------",
    oll: "EDGES:----OOOO----,CORNERS:----OOOO,CENTERS:------",
};

export interface CaseLine {
    alg: string;
    chunks: string[];
    moves: number;
}

export interface CasePresentation {
    diagram: string;
    player: { setup: string; anchor: "start" | "end"; mask?: string };
    main: CaseLine;
    alternatives: CaseLine[];
}

const withoutGrouping = (alg: string) => alg.replace(/[()]/g, "").replace(/\s+/g, " ").trim();

const line = (alg: string): CaseLine => ({
    alg,
    chunks: alg.match(/\([^)]*\)|\S+/g) ?? [],
    moves: withoutGrouping(alg)
        .split(" ")
        .filter((move) => move && !/^[xyz]/.test(move)).length,
});

export function presentCase(
    c: Pick<AlgCase, "alg" | "algDisplay" | "alternatives" | "setup">,
    stage?: string,
    puzzle = "3x3x3",
): CasePresentation {
    return {
        diagram: c.setup ? new Alg(c.setup).invert().toString() : withoutGrouping(c.alg),
        player: {
            setup: c.setup ? `${YELLOW_UP} ${c.setup}` : YELLOW_UP,
            anchor: c.setup ? "start" : "end",
            mask: stage && puzzle === "3x3x3" ? PLAYER_MASKS[stage] : undefined,
        },
        main: line(c.algDisplay ?? c.alg),
        alternatives: (c.alternatives ?? []).map(line),
    };
}
