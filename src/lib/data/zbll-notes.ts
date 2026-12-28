import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES, type Face } from "$lib/cube/orientation";
import type { AlgCase } from "./types";

export type Relation = "倒轉" | "反手";

export interface NoteCase extends AlgCase {
    turn: string;
    lines: string[];
    from?: { name: string; relation: Relation };
}

export interface NoteRow {
    right: Face;
    says: string;
    cases: NoteCase[];
}

export interface GroupNote {
    rows: NoteRow[];
    chains: string[][];
}

const TURNS = ["", "y", "y2", "y'"];
const YELLOW_UP = "x2";
const RIGHT_CORNER_COLOR: Face = "L";

const RIGHT_CORNER = 9;
const RIGHT_EDGE = 10;
const RIGHT_FAR_CORNER = 11;
const FRONT_CORNER = 18;
const FRONT_EDGE = 19;

export const RIGHT_SIDE = [RIGHT_CORNER, RIGHT_EDGE, RIGHT_FAR_CORNER, FRONT_CORNER];

function colorsAfter(setup: string): Face[] {
    return stickersAfter(`${YELLOW_UP} ${setup}`).map((sticker) => FACES[Math.floor(sticker / 9)]);
}

function sameColors(alg: string): string {
    const setups = TURNS.map((turn) => `${turn} ${invertAlg(alg)}`.trim());
    return setups.find((setup) => colorsAfter(setup)[RIGHT_CORNER] === RIGHT_CORNER_COLOR) ?? setups[0];
}

export function edgesSeen(c: AlgCase): { right: Face; front: Face } {
    const colors = colorsAfter(c.setup ?? invertAlg(c.alg));
    return { right: colors[RIGHT_EDGE], front: colors[FRONT_EDGE] };
}

function noteCase(name: string, turn: string, lines: string[], from?: NoteCase["from"]): NoteCase {
    const alg = [turn, ...lines].filter(Boolean).join(" ");
    return { name, turn, lines, from, alg, setup: sameColors(alg) };
}

export const zbllNotes: Record<string, GroupNote> = {
    "Pi 5": {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("Pi 51", "y2", ["R2 (D R' U2 R D')", "(R' U' R' U R2)", "(D R' U2 R D') R2"]),
                    noteCase("Pi 58", "", ["R2 (D R' U2 R D')", "(R2 U' R U R)", "(D R' U2 R D') R2"], {
                        name: "Pi 51",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 54", "y", ["(R' U' R')", "(D' R U R' D) (R U2 R')", "(D' R U2 R' D) R2"]),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("Pi 52", "y", ["(R U R' U' R U R2)", "(D' R U' R' D)", "(R U' R U2 R')"]),
                    noteCase("Pi 59", "y'", ["(R' U' R U R' U' R2)", "(D R' U R D')", "(R' U R' U2 R)"], {
                        name: "Pi 52",
                        relation: "反手",
                    }),
                    noteCase("Pi 53", "", ["F (U R' U')", "(R2 U' R2) (U2 R U2)", "(R U R') F'"]),
                ],
            },
            {
                right: "B",
                says: "中間和前角同色",
                cases: [
                    noteCase("Pi 57", "y2", ["(R U2 R' U R')", "(D' R U R' D)", "(R2 U' R' U R U' R')"], {
                        name: "Pi 52",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 60", "y", ["(R U2 R' U') F'", "(R U2 R' U' R U' R')", "F (R U' R')"]),
                    noteCase("Pi 56", "", ["R2 (D' R U R' D)", "(R U R U' R')", "(U R U R' U R)"]),
                ],
            },
            {
                right: "F",
                says: "中間是前角對面色",
                cases: [
                    noteCase("Pi 49", "y2", ["(R' U2 R U' R)", "(D R' U' R D')", "(R2 U R U' R' U R)"], {
                        name: "Pi 57",
                        relation: "反手",
                    }),
                    noteCase("Pi 50", "y'", ["(R U R') F'", "(R U R' U R U2 R')", "F (U R U2 R')"], {
                        name: "Pi 60",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 55", "", ["R2 (D R' U' R D')", "(R' U' R' U R)", "(U' R' U' R U' R')"], {
                        name: "Pi 56",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["Pi 51", "Pi 58"],
            ["Pi 54"],
            ["Pi 59", "Pi 52", "Pi 57", "Pi 49"],
            ["Pi 53"],
            ["Pi 60", "Pi 50"],
            ["Pi 56", "Pi 55"],
        ],
    },
};
