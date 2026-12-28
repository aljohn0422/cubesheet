import { algTokens } from "$lib/cube/alg-steps";
import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES, type Face } from "$lib/cube/orientation";
import type { AlgCase, AlgSection } from "./types";
import { isCase } from "./util";

export type Relation = "倒轉" | "反手" | "倒序";

export interface NoteCase extends AlgCase {
    from?: { name: string; relation: Relation };
    otherSide?: boolean;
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
const LAST_TURNS = ["", ...FACES.flatMap((face) => [face, `${face}2`, `${face}'`])];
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

function sameColors(setup: string): string {
    const setups = TURNS.map((turn) => `${turn} ${setup}`.trim());
    return setups.find((setup) => colorsAfter(setup)[RIGHT_CORNER] === RIGHT_CORNER_COLOR) ?? setups[0];
}

export function edgesSeen(c: AlgCase): { right: Face; front: Face } {
    const colors = colorsAfter(c.setup ?? invertAlg(c.alg));
    return { right: colors[RIGHT_EDGE], front: colors[FRONT_EDGE] };
}

const noteCase = (name: string, alg: string, from?: NoteCase["from"]): NoteCase => ({ name, alg, from, setup: sameColors(invertAlg(alg)) });

const otherSide = (name: string, alg: string): NoteCase => ({ ...noteCase(name, alg), otherSide: true });

export const zbllNotes: Record<string, GroupNote> = {
    S3: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("S 26", "R' U2 R2 D R' U R D' R2 U' R U R' U R", {
                        name: "S 28",
                        relation: "倒序",
                    }),
                    noteCase("S 28", "y' R U R' U R U' R2 D' R U R' D R2 U2 R'"),
                    noteCase("S 32", "y R2 U R U' R2 U' R U R' D R' U R D'"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("S 25", "y2 R2 D R' U2 R D' R' U' R' U R U2 R'", {
                        name: "S 27",
                        relation: "倒序",
                    }),
                    noteCase("S 30", "y R' U2 R2 U R D' R U R' D R2 U' R U' R'"),
                    noteCase("S 35", "y2 R2 D r' U2 r D' R' U' R' U R U2 R'", {
                        name: "S 34",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("S 31", "R' U' R U' R' U' L U' R U' L' U' L U' L'"),
                    noteCase("S 33", "y' R' U' R' U R2 D' U2 R U R' U' D R'"),
                    noteCase("S 34", "y' R' U2 R U R' U' R' D' r U2 r' D R2"),
                ],
            },
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("S 27", "y' R' U2 R U R' U' R' D' R U2 R' D R2"),
                    noteCase("S 36", "y R' D U' R' U R U2 D' R2 U R' U' R'", {
                        name: "S 33",
                        relation: "倒序",
                    }),
                    noteCase("S 29", "y2 R U' L' U R' U' L"),
                ],
            },
        ],
        chains: [
            ["S 28", "S 26"],
            ["S 32"],
            ["S 27", "S 25"],
            ["S 30"],
            ["S 34", "S 35"],
            ["S 31"],
            ["S 33", "S 36"],
            ["S 29"],
        ],
    },
    AS3: {
        rows: [
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("AS 28", "R U2 R2 D' R U' R' D R2 U R' U' R U' R'", {
                        name: "S 26",
                        relation: "反手",
                    }),
                    noteCase("AS 26", "y R' U' R U' R' U R2 D R' U' R D' R2 U2 R", {
                        name: "S 28",
                        relation: "反手",
                    }),
                    noteCase("AS 32", "y' R2 U' R' U R2 U R' U' R D' R U' R' D", {
                        name: "S 32",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("AS 27", "y2 R2 D' R U2 R' D R U R U' R' U2 R", {
                        name: "S 25",
                        relation: "反手",
                    }),
                    noteCase("AS 29", "R U R' U R2 D' R U' R' D R' U' R2 U2 R", {
                        name: "S 30",
                        relation: "倒轉",
                    }),
                    noteCase("AS 36", "y2 R2 D' r U2 r' D R U R U' R' U2 R", {
                        name: "S 35",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("AS 31", "R U R' U R U L' U R' U L U L' U L", {
                        name: "S 31",
                        relation: "反手",
                    }),
                    noteCase("AS 34", "y R U R U' R2 D U2 R' U' R U D' R", {
                        name: "S 33",
                        relation: "反手",
                    }),
                    noteCase("AS 33", "y R U2 R' U' R U R D r' U2 r D' R2", {
                        name: "S 34",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("AS 25", "y R U2 R' U' R U R D R' U2 R D' R2", {
                        name: "S 27",
                        relation: "反手",
                    }),
                    noteCase("AS 35", "y' R D' U R U' R' U2 D R2 U' R U R", {
                        name: "S 36",
                        relation: "反手",
                    }),
                    noteCase("AS 30", "y2 R' U L U' R U L'", {
                        name: "S 29",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["AS 26", "AS 28"],
            ["AS 32"],
            ["AS 25", "AS 27"],
            ["AS 29"],
            ["AS 33", "AS 36"],
            ["AS 31"],
            ["AS 34", "AS 35"],
            ["AS 30"],
        ],
    },
    "Pi 3": {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("Pi 28", "L' R U2 R2 U' R2 U' R' U' L U R' U2 R", {
                        name: "Pi 26",
                        relation: "倒序",
                    }),
                    noteCase("Pi 29", "R U' L' U R' U' L U' R U' L' U R' U' L"),
                    noteCase("Pi 35", "y R U2 R' U' R U' R2 U L U' R U L'"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("Pi 26", "y' R U2 R' U L U' R' U' R2 U' R2 U2 R L'"),
                    noteCase("Pi 25", "R' U' R' D' R U' R' D R2 U R' U' R U R' U R", {
                        name: "Pi 27",
                        relation: "倒序",
                    }),
                    noteCase("Pi 31", "F U R U' R2 F' R2 U R' F' U' F U2 R U' R'"),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("Pi 30", "y F U R U' R' U R U' R2 F' R U R U' R'"),
                    noteCase("Pi 27", "y R U R' U R U' R' U R2 D R' U' R D' R' U' R'"),
                    noteCase("Pi 34", "y L' U R U' L U R2 U' R U' R' U2 R", {
                        name: "Pi 35",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("Pi 32", "y' R U R' U R U' R2 F R F' R U' R' F' U F"),
                    noteCase("Pi 33", "y' R' U L U' R U L' U' R U2 R' U' R U' R'", {
                        name: "Pi 36",
                        relation: "倒序",
                    }),
                    noteCase("Pi 36", "R' U' R U' R' U2 R U' L' U R U' L U R'"),
                ],
            },
        ],
        chains: [
            ["Pi 26", "Pi 28"],
            ["Pi 29"],
            ["Pi 35", "Pi 34"],
            ["Pi 27", "Pi 25"],
            ["Pi 31"],
            ["Pi 30"],
            ["Pi 32"],
            ["Pi 36", "Pi 33"],
        ],
    },
    "Pi 4": {
        rows: [
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("Pi 39", "L R' U2 R2 U R2 U R U L' U' R U2 R'", {
                        name: "Pi 28",
                        relation: "反手",
                    }),
                    noteCase("Pi 42", "R' U L U' R U L' U R' U L U' R U L'", {
                        name: "Pi 29",
                        relation: "反手",
                    }),
                    noteCase("Pi 46", "y' R' U2 R U R' U R2 U' L' U R' U' L", {
                        name: "Pi 35",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("Pi 37", "y R' U2 R U' L' U R U R2 U R2 U2 R' L", {
                        name: "Pi 26",
                        relation: "反手",
                    }),
                    noteCase("Pi 38", "R U R D R' U R D' R2 U' R U R' U' R U' R'", {
                        name: "Pi 25",
                        relation: "反手",
                    }),
                    noteCase("Pi 43", "R U R' U2 F' U F R U' R2 F R2 U R' U' F'", {
                        name: "Pi 31",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("Pi 41", "R U R' U' R' F R2 U R' U' R U R' U' F'", {
                        name: "Pi 30",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 40", "y' R' U' R U' R' U R U' R2 D' R U R' D R U R", {
                        name: "Pi 27",
                        relation: "反手",
                    }),
                    noteCase("Pi 47", "y' L U' R' U L' U' R2 U R' U R U2 R'", {
                        name: "Pi 34",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("Pi 44", "y' F' U' F R U R' F R' F' R2 U R' U' R U' R'", {
                        name: "Pi 32",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 48", "y R U' L' U R' U' L U R' U2 R U R' U R", {
                        name: "Pi 33",
                        relation: "反手",
                    }),
                    noteCase("Pi 45", "R U R' U R U2 R' U L U' R' U L' U' R", {
                        name: "Pi 36",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["Pi 37", "Pi 39"],
            ["Pi 42"],
            ["Pi 46", "Pi 47"],
            ["Pi 40", "Pi 38"],
            ["Pi 43"],
            ["Pi 41"],
            ["Pi 44"],
            ["Pi 45", "Pi 48"],
        ],
    },
    "Pi 1": {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("Pi 1", "R' U2 R U' L U2 R' U' R U R' U R L'"),
                    noteCase("Pi 2", "R U2 R' U L' U2 R U R' U' R U' R' L", {
                        name: "Pi 1",
                        relation: "反手",
                    }),
                    noteCase("Pi 7", "y R U2 R2 U' R U' R' U2 F R U R U' R' F'"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("Pi 3", "y2 R' U' R' D' R U R' D R' U R' U R U2 R'", {
                        name: "Pi 4",
                        relation: "反手",
                    }),
                    noteCase("Pi 6", "y' R U L' R' U2 R U2 R' U2 L U' R U2 R'"),
                    noteCase("Pi 10", "R U' L U' R' U L' U' R' U' R2 U' R2 U2 R"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("Pi 4", "y2 R U R D R' U' R D' R U' R U' R' U2 R"),
                    noteCase("Pi 5", "y R' U' L R U2 R' U2 R U2 L' U R' U2 R", {
                        name: "Pi 6",
                        relation: "反手",
                    }),
                    noteCase("Pi 11", "R' U L' U R U' L U R U R2 U R2 U2 R'", {
                        name: "Pi 10",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("Pi 8", "y F U R U' R' U R U2 R' U' R U R' F'"),
                    noteCase("Pi 9", "R U R' U L' U2 R U R' U2 L R U2 R'"),
                    noteCase("Pi 12", "R' U' R U' L U2 R' U' R U2 L' R' U2 R", {
                        name: "Pi 9",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["Pi 1", "Pi 2"],
            ["Pi 7"],
            ["Pi 4", "Pi 3"],
            ["Pi 6", "Pi 5"],
            ["Pi 10", "Pi 11"],
            ["Pi 8"],
            ["Pi 9", "Pi 12"],
        ],
    },
    H1: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("H 1", "y L R' U' R U' R' U R U2 L' U R' U2 R", {
                        name: "Pi 1",
                        relation: "倒轉",
                    }),
                    noteCase("H 2", "y' L' R U R' U R U' R' U2 L U' R U2 R'", {
                        name: "H 1",
                        relation: "反手",
                    }),
                    noteCase("H 7", "F R U R' U' R' F' U2 R U R' U R2 U2 R'", {
                        name: "Pi 7",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("H 3", "y R U2 R' U' R U' R D' R U' R' D R U R", {
                        name: "H 4",
                        relation: "反手",
                    }),
                    noteCase("H 6", "y2 R' U2 R U' L U2 R' U2 R U2 R' L' U R", {
                        name: "H 5",
                        relation: "反手",
                    }),
                    noteCase("H 10", "R' U2 R L U2 R' U R U2 L' U R' U R", {
                        name: "H 11",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("H 4", "y' R' U2 R U R' U R' D R' U R D' R' U' R'", {
                        name: "Pi 4",
                        relation: "倒轉",
                    }),
                    noteCase("H 5", "y2 R U2 R' U L' U2 R U2 R' U2 R L U' R'", {
                        name: "Pi 6",
                        relation: "倒轉",
                    }),
                    noteCase("H 11", "R U2 R' L' U2 R U' R' U2 L U' R U' R'", {
                        name: "Pi 9",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("H 8", "y' F R U' R' U R U2 R' U' R U R' U' F'", {
                        name: "Pi 8",
                        relation: "倒轉",
                    }),
                    noteCase("H 9", "y' R U2 R2 U' R2 U' R' U' L' U R' U' L U' R", {
                        name: "H 12",
                        relation: "反手",
                    }),
                    noteCase("H 12", "y R' U2 R2 U R2 U R U L U' R U L' U R'", {
                        name: "Pi 10",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["H 1", "H 2"],
            ["H 7"],
            ["H 4", "H 3"],
            ["H 5", "H 6"],
            ["H 12", "H 9"],
            ["H 8"],
            ["H 11", "H 10"],
        ],
    },
    "Pi 2": {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("Pi 16", "R U2 R D' R U' R' D R' U' R2 U2 R"),
                    noteCase("Pi 17", "R U2 R2 U' R2 U' R' U R' U2 L U' R U L'"),
                    noteCase("Pi 23", "R U' L' U R' U' L U' R U R' U R U2 R'"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("Pi 15", "R' U2 R' D R' U R D' R U R2 U2 R'", {
                        name: "Pi 16",
                        relation: "反手",
                    }),
                    noteCase("Pi 18", "R' U2 R2 U R2 U R U' R U2 L' U R' U' L", {
                        name: "Pi 17",
                        relation: "反手",
                    }),
                    noteCase("Pi 22", "R' U L U' R U L' U R' U' R U' R' U2 R", {
                        name: "Pi 23",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("Pi 13", "y R2 D' R U2 R' D R2 U R2 D' R U R' D R2"),
                    noteCase("Pi 14", "y' R2 D R' U2 R D' R2 U' R2 D R' U' R D' R2", {
                        name: "Pi 13",
                        relation: "反手",
                    }),
                    noteCase("Pi 19", "y R U2 R2 U' R2 U' R D' r U2 r' D R2"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("Pi 20", "L' U2 L U L' U' R U2 R' U2 L U R U' R'"),
                    noteCase("Pi 21", "R' U L U' R U' L' U' L U' L'", {
                        name: "Pi 24",
                        relation: "反手",
                    }),
                    noteCase("Pi 24", "R U' L' U R' U L U L' U L"),
                ],
            },
        ],
        chains: [
            ["Pi 16", "Pi 15"],
            ["Pi 17", "Pi 18"],
            ["Pi 23", "Pi 22"],
            ["Pi 13", "Pi 14"],
            ["Pi 19"],
            ["Pi 20"],
            ["Pi 24", "Pi 21"],
        ],
    },
    H2: {
        rows: [
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("H 14", "y2 R' U2 R2 U R D' R U R' D R' U2 R'", {
                        name: "Pi 16",
                        relation: "倒轉",
                    }),
                    noteCase("H 13", "y' R2 D R' U R D' R2 U R2 D R' U2 R D' R2", {
                        name: "H 15",
                        relation: "反手",
                    }),
                    noteCase("H 19", "y2 R U R' U' L' U2 R U2 R' U L U' L' U2 L", {
                        name: "Pi 20",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("H 16", "R U2 R2 U' R' D R' U' R D' R U2 R", {
                        name: "H 14",
                        relation: "反手",
                    }),
                    noteCase("H 17", "y L' U R U' L U2 R' U R' U' R2 U' R2 U2 R", {
                        name: "H 18",
                        relation: "反手",
                    }),
                    noteCase("H 23", "R' U2 R U R' U R U' L U' R' U L' U' R", {
                        name: "H 24",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("H 15", "y' R2 D' R U' R' D R2 U' R2 D' R U2 R' D R2", {
                        name: "Pi 13",
                        relation: "倒轉",
                    }),
                    noteCase("H 18", "y L U' R' U L' U2 R U' R U R2 U R2 U2 R'", {
                        name: "Pi 17",
                        relation: "倒轉",
                    }),
                    noteCase("H 22", "y' L U L' U L U R' U L' U' R", {
                        name: "H 21",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("H 20", "y' R2 D' r U2 r' D R' U R2 U R2 U2 R'", {
                        name: "Pi 19",
                        relation: "倒轉",
                    }),
                    noteCase("H 24", "y2 R U2 R' U' R U' R' U L' U R U' L U R'", {
                        name: "Pi 23",
                        relation: "倒轉",
                    }),
                    noteCase("H 21", "y' L' U' L U' L' U' R U' L U R'", {
                        name: "Pi 24",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["H 14", "H 16"],
            ["H 18", "H 17"],
            ["H 24", "H 23"],
            ["H 15", "H 13"],
            ["H 20"],
            ["H 19"],
            ["H 21", "H 22"],
        ],
    },
    U1: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("U 1", "y2 R U' R' U' R U2 R' U' R' D' R U2 R' D R"),
                    noteCase("U 5", "y R U2 R2 D' R U2 R' D R2 U' R' U2 R U2 R'"),
                    noteCase("U 9", "y' R' U' L U' R U L' U R' U' R U' R' U R"),
                ],
            },
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("U 3", "R2 D r' U2 r D' R' U2 R'"),
                    noteCase("U 4", "y' R2 D R' U R D' R2 U R U2 R'"),
                    noteCase("U 7", "R' D' r U2 r' D R U2 R U' R' U' R U' R'"),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("U 2", "y R U2 R D R' U2 R D' R' U2 R' U' R U' R'"),
                    noteCase("U 6", "R2 D R' U2 R D' R' U2 R'"),
                    noteCase("U 12", "y R U' R' U R U R' U2 R' D' R U R' D R2 U R'"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("U 8", "R' U R D' R U R' D R2 U' R U R U2 R"),
                    noteCase("U 10", "R2 D R' U2 R U D' R U R2 U' R' U' R2"),
                    noteCase("U 11", "y' R U R' U R U' R' U R U' R' U' L' U R U' R' L"),
                ],
            },
        ],
        chains: [
            ["U 1"],
            ["U 5"],
            ["U 9"],
            ["U 3"],
            ["U 4"],
            ["U 7"],
            ["U 2"],
            ["U 6"],
            ["U 12"],
            ["U 8"],
            ["U 10"],
            ["U 11"],
        ],
    },
    U2: {
        rows: [
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("U 15", "y2 R' U R U R' U2 R U R D R' U2 R D' R'", {
                        name: "U 1",
                        relation: "反手",
                    }),
                    noteCase("U 18", "y' R' U2 R2 D R' U2 R D' R2 U R U2 R' U2 R", {
                        name: "U 5",
                        relation: "反手",
                    }),
                    noteCase("U 22", "y R U L' U R' U' L U' R U R' U R U' R'", {
                        name: "U 9",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("U 13", "R2 D' r U2 r' D R U2 R", {
                        name: "U 3",
                        relation: "反手",
                    }),
                    noteCase("U 14", "y R2 D' R U' R' D R2 U' R' U2 R", {
                        name: "U 4",
                        relation: "反手",
                    }),
                    noteCase("U 19", "R D r' U2 r D' R' U2 R' U R U R' U R", {
                        name: "U 7",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("U 16", "y' R' U2 R' D' R U2 R' D R U2 R U R' U R", {
                        name: "U 2",
                        relation: "反手",
                    }),
                    noteCase("U 17", "R2 D' R U2 R' D R U2 R", {
                        name: "U 6",
                        relation: "反手",
                    }),
                    noteCase("U 23", "y' R' U R U' R' U' R U2 R D R' U' R D' R2 U' R", {
                        name: "U 12",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("U 20", "R U' R' D R' U' R D' R2 U R' U' R' U2 R'", {
                        name: "U 8",
                        relation: "反手",
                    }),
                    noteCase("U 21", "R2 D' R U2 R' U' D R' U' R2 U R U R2", {
                        name: "U 10",
                        relation: "反手",
                    }),
                    noteCase("U 24", "y R' U' R U' R' U R U' R' U R U L U' R' U R L'", {
                        name: "U 11",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["U 15"],
            ["U 18"],
            ["U 22"],
            ["U 13"],
            ["U 14"],
            ["U 19"],
            ["U 16"],
            ["U 17"],
            ["U 23"],
            ["U 20"],
            ["U 21"],
            ["U 24"],
        ],
    },
    L1: {
        rows: [
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("L 2", "y2 R D R' U2 R D' R' U' R' U2 R U' R' U' R", {
                        name: "U 1",
                        relation: "倒序",
                    }),
                    noteCase("L 1", "R' U' R U' R' U2 R' D' R U2 R' D R U2 R", {
                        name: "U 2",
                        relation: "倒序",
                    }),
                    noteCase("L 7", "R' U' R U' R' U' R U2 R D r' U2 r D' R'", {
                        name: "U 7",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("L 4", "y R' U2 R' D' r U2 r' D R2", {
                        name: "U 3",
                        relation: "倒序",
                    }),
                    noteCase("L 5", "y R' U2 R U2 R' U' R2 D R' U2 R D' R2 U2 R", {
                        name: "U 5",
                        relation: "倒序",
                    }),
                    noteCase("L 11", "y R' U R2 D R' U R D' R' U2 R' U R U R' U' R", {
                        name: "U 12",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("L 3", "R' U2 R U R2 D' R U R' D R2", {
                        name: "U 4",
                        relation: "倒序",
                    }),
                    noteCase("L 6", "y R' U2 R' D' R U2 R' D R2", {
                        name: "U 6",
                        relation: "倒序",
                    }),
                    noteCase("L 10", "y R U R' U' R U' R' U L' U R U' L U' R'", {
                        name: "U 9",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("L 8", "y2 R U2 R U R U' R2 D R' U R D' R U R'", {
                        name: "U 8",
                        relation: "倒序",
                    }),
                    noteCase("L 9", "y R2 U' R' U' R2 U R D' U R U2 R' D R2", {
                        name: "U 10",
                        relation: "倒序",
                    }),
                    noteCase("L 12", "L R' U' R U L' U' R' U' R U R' U' R U R' U R", {
                        name: "U 11",
                        relation: "倒序",
                    }),
                ],
            },
        ],
        chains: [
            ["L 2"],
            ["L 5"],
            ["L 10"],
            ["L 4"],
            ["L 3"],
            ["L 7"],
            ["L 1"],
            ["L 6"],
            ["L 11"],
            ["L 8"],
            ["L 9"],
            ["L 12"],
        ],
    },
    L4: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("L 39", "y2 R' D' R U2 R' D R U R U2 R' U R U R'", {
                        name: "U 1",
                        relation: "倒轉",
                    }),
                    noteCase("L 37", "R U R' U R U2 R D R' U2 R D' R' U2 R'", {
                        name: "U 2",
                        relation: "倒轉",
                    }),
                    noteCase("L 44", "R U R' U R U R' U2 R' D' r U2 r' D R", {
                        name: "U 7",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("L 40", "y' R U2 R D r' U2 r D' R2", {
                        name: "U 3",
                        relation: "倒轉",
                    }),
                    noteCase("L 42", "y' R U2 R' U2 R U R2 D' R U2 R' D R2 U2 R'", {
                        name: "U 5",
                        relation: "倒轉",
                    }),
                    noteCase("L 45", "y' R U' R2 D' R U' R' D R U2 R U' R' U' R U R'", {
                        name: "U 12",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("L 38", "R U2 R' U' R2 D R' U' R D' R2", {
                        name: "U 4",
                        relation: "倒轉",
                    }),
                    noteCase("L 41", "y' R U2 R D R' U2 R D' R2", {
                        name: "U 6",
                        relation: "倒轉",
                    }),
                    noteCase("L 46", "y' R' U' R U R' U R U' L U' R' U L' U R", {
                        name: "U 9",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("L 43", "y2 R' U2 R' U' R' U R2 D' R U' R' D R' U' R", {
                        name: "U 8",
                        relation: "倒轉",
                    }),
                    noteCase("L 47", "y' R2 U R U R2 U' R' D U' R' U2 R D' R2", {
                        name: "U 10",
                        relation: "倒轉",
                    }),
                    noteCase("L 48", "L' R U R' U' L U R U R' U' R U R' U' R U' R'", {
                        name: "U 11",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["L 39"],
            ["L 42"],
            ["L 46"],
            ["L 40"],
            ["L 38"],
            ["L 44"],
            ["L 37"],
            ["L 41"],
            ["L 45"],
            ["L 43"],
            ["L 47"],
            ["L 48"],
        ],
    },
    L2: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("L 19", "y R' U2 R U2 D' R U' R U R U' R2 D"),
                    noteCase("L 23", "y R' U2 R U R' U' R' D' R U R' D R U R"),
                    noteCase("L 24", "R U R' U' L' U2 R U2 R' U2 L"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("L 14", "y' R U' R' U R U' R' U' R U R2 D' R U' R' D R"),
                    noteCase("L 17", "R' U' L U' R U L' U R' U' R U2 R' U2 R"),
                    noteCase("L 22", "y2 R' U' R U' R D R' U2 R D' R2 U R U' R' U R"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("L 13", "R2 D r' U2 M' U' R D' R' U' R'"),
                    noteCase("L 15", "y2 L U' R U R' L' U2 R U' R' U' R U' R'"),
                    noteCase("L 20", "y2 L R U' R' U L' R U R' U R U' R'"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("L 16", "y2 L U' R U L' U R U2 R U' R U R' U2 R2"),
                    noteCase("L 18", "R2 D R' U R D' R' U' R'"),
                    noteCase("L 21", "y' R U R D R' U2 R D' R' U' R' U R U R'"),
                ],
            },
        ],
        chains: [
            ["L 19"],
            ["L 23"],
            ["L 24"],
            ["L 14"],
            ["L 17"],
            ["L 22"],
            ["L 13"],
            ["L 15"],
            ["L 20"],
            ["L 16"],
            ["L 18"],
            ["L 21"],
        ],
    },
    L3: {
        rows: [
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("L 32", "y' R U2 R' U2 D R' U R' U' R' U R2 D'", {
                        name: "L 19",
                        relation: "反手",
                    }),
                    noteCase("L 33", "y' R U2 R' U' R U R D R' U' R D' R' U' R'", {
                        name: "L 23",
                        relation: "反手",
                    }),
                    noteCase("L 36", "R' U' R U L U2 R' U2 R U2 L'", {
                        name: "L 24",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("L 27", "y R' U R U' R' U R U R' U' R2 D R' U R D' R'", {
                        name: "L 14",
                        relation: "反手",
                    }),
                    noteCase("L 30", "R U L' U R' U' L U' R U R' U2 R U2 R'", {
                        name: "L 17",
                        relation: "反手",
                    }),
                    noteCase("L 34", "y2 R U R' U R' D' R U2 R' D R2 U' R' U R U' R'", {
                        name: "L 22",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("L 25", "R2 D' r U2 M U R' D R U R", {
                        name: "L 13",
                        relation: "反手",
                    }),
                    noteCase("L 26", "y2 L' U R' U' R L U2 R' U R U R' U R", {
                        name: "L 15",
                        relation: "反手",
                    }),
                    noteCase("L 31", "y2 L' R' U R U' L R' U' R U' R' U R", {
                        name: "L 20",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("L 28", "y2 L' U R' U' L U' R' U2 R' U R' U' R U2 R2", {
                        name: "L 16",
                        relation: "反手",
                    }),
                    noteCase("L 29", "R2 D' R U' R' D R U R", {
                        name: "L 18",
                        relation: "反手",
                    }),
                    noteCase("L 35", "y R' U' R' D' R U2 R' D R U R U' R' U' R", {
                        name: "L 21",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["L 32"],
            ["L 33"],
            ["L 36"],
            ["L 27"],
            ["L 30"],
            ["L 34"],
            ["L 25"],
            ["L 26"],
            ["L 31"],
            ["L 28"],
            ["L 29"],
            ["L 35"],
        ],
    },
    T1: {
        rows: [
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("T 4", "R D R' U' R D' R2 U R U' R' U' R U R' U' R", {
                        name: "L 14",
                        relation: "倒序",
                    }),
                    noteCase("T 6", "y' R' U' R' D' R U R' D R2", {
                        name: "L 18",
                        relation: "倒序",
                    }),
                    noteCase("T 9", "y L U2 R' U2 R U2 L' U' R' U R", {
                        name: "L 24",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("T 2", "y R2 U2 R' U R U' R U2 R U L' U R U' L", {
                        name: "L 16",
                        relation: "倒序",
                    }),
                    noteCase("T 5", "R U2 R' U2 R U' R' U L' U R U' L U' R'", {
                        name: "L 17",
                        relation: "倒序",
                    }),
                    noteCase("T 10", "y2 R U R D R' U R D' R' U' R' U R U2 R'", {
                        name: "L 23",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("T 3", "y' R' U' R' D' R U' M' U2 r' D R2", {
                        name: "L 13",
                        relation: "倒序",
                    }),
                    noteCase("T 1", "y2 R' U' R U' R' U' R U2 L' R' U R U' L", {
                        name: "L 15",
                        relation: "倒序",
                    }),
                    noteCase("T 8", "R' U' R U R' U R L' U R' U' R L", {
                        name: "L 20",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("T 7", "y2 D R2 U' R U R U' R D' U2 R U2 R'", {
                        name: "L 19",
                        relation: "倒序",
                    }),
                    noteCase("T 11", "y2 R U R' U' R U R2 D' R U2 R' D R U' R U' R'", {
                        name: "L 22",
                        relation: "倒序",
                    }),
                    noteCase("T 12", "R' U R U R' U' R' D' R U2 R' D R U R", {
                        name: "L 21",
                        relation: "倒序",
                    }),
                ],
            },
        ],
        chains: [
            ["T 7"],
            ["T 10"],
            ["T 9"],
            ["T 4"],
            ["T 5"],
            ["T 11"],
            ["T 3"],
            ["T 1"],
            ["T 8"],
            ["T 2"],
            ["T 6"],
            ["T 12"],
        ],
    },
    T2: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("T 14", "R' D' R U R' D R2 U' R' U R U R' U' R U R'", {
                        name: "L 14",
                        relation: "倒轉",
                    }),
                    noteCase("T 17", "y R U R D R' U' R D' R2", {
                        name: "L 18",
                        relation: "倒轉",
                    }),
                    noteCase("T 22", "y' L' U2 R U2 R' U2 L U R U' R'", {
                        name: "L 24",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("T 16", "y' R2 U2 R U' R' U R' U2 R' U' L U' R' U L'", {
                        name: "L 16",
                        relation: "倒轉",
                    }),
                    noteCase("T 18", "R' U2 R U2 R' U R U' L U' R' U L' U R", {
                        name: "L 17",
                        relation: "倒轉",
                    }),
                    noteCase("T 21", "y2 R' U' R' D' R U' R' D R U R U' R' U2 R", {
                        name: "L 23",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("T 13", "y R U R D R' U M U2 r D' R2", {
                        name: "L 13",
                        relation: "倒轉",
                    }),
                    noteCase("T 15", "y2 R U R' U R U R' U2 L R U' R' U L'", {
                        name: "L 15",
                        relation: "倒轉",
                    }),
                    noteCase("T 20", "R U R' U' R U' R' L U' R U R' L'", {
                        name: "L 20",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("T 19", "y2 D' R2 U R' U' R' U R' D U2 R' U2 R", {
                        name: "L 19",
                        relation: "倒轉",
                    }),
                    noteCase("T 24", "y2 R' U' R U R' U' R2 D R' U2 R D' R' U R' U R", {
                        name: "L 22",
                        relation: "倒轉",
                    }),
                    noteCase("T 23", "R U' R' U' R U R D R' U2 R D' R' U' R'", {
                        name: "L 21",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["T 19"],
            ["T 21"],
            ["T 22"],
            ["T 14"],
            ["T 18"],
            ["T 24"],
            ["T 13"],
            ["T 15"],
            ["T 20"],
            ["T 16"],
            ["T 17"],
            ["T 23"],
        ],
    },
    S1: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("S 7", "y R' U' R U R2 U' R' U' R U D' R U R' D R'"),
                    noteCase("S 9", "y R' U2 R' D R' U R D' R' U' R' U R' U R"),
                    noteCase("S 10", "R U R' U R2 D R' U2 R D' R2"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("S 3", "y R U R' U2 R' D' R U' R' D R2 U2 R'"),
                    noteCase("S 5", "R U R' U' R U R2 D' r U2 r' D R2 U2 R'"),
                    noteCase("S 12", "y2 R U2 R D R' U2 R D' R' U R' U R U2 R'"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("S 2", "y' R U2 R D R' U' R D' R2 U R U2 R'"),
                    noteCase("S 4", "R' U2 R U2 R' U R L' U R' U' R L"),
                    noteCase("S 8", "R U R' U R2 D r' U2 r D' R2"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("S 1", "y2 L' U2 L U2 R U' L' U R' L"),
                    noteCase("S 6", "y R' U2 R' D R' U R D' R U R U' R U' R'"),
                    noteCase("S 11", "y R' D' R U2 R' D R U' R U R' U2 R U R'"),
                ],
            },
        ],
        chains: [
            ["S 7"],
            ["S 9"],
            ["S 10"],
            ["S 3"],
            ["S 5"],
            ["S 12"],
            ["S 2"],
            ["S 4"],
            ["S 8"],
            ["S 1"],
            ["S 6"],
            ["S 11"],
        ],
    },
    S4: {
        rows: [
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("S 44", "y2 R' D R' U R D' U R U' R' U' R2 U R U' R'", {
                        name: "S 7",
                        relation: "倒序",
                    }),
                    noteCase("S 40", "y L R U' R' U L' R U R' U2 R U2 R'", {
                        name: "S 4",
                        relation: "倒序",
                    }),
                    noteCase("S 38", "y R' U2 R2 D R' U' R D' R' U2 R' U R", {
                        name: "S 3",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("S 39", "y' R' U2 R U R2 D' R U' R' D R U2 R", {
                        name: "S 2",
                        relation: "倒序",
                    }),
                    noteCase("S 41", "y' R' U2 R2 D r' U2 r D' R2 U R U' R' U R", {
                        name: "S 5",
                        relation: "倒序",
                    }),
                    noteCase("S 48", "R2 D' R U2 R' D R2 U R' U R", {
                        name: "S 10",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("S 46", "y2 R' U2 R U R' U R' D' R U2 R' D R U2 R", {
                        name: "S 12",
                        relation: "倒序",
                    }),
                    noteCase("S 45", "y' R U R' U R' U' R' D' R U R' D R' U2 R'", {
                        name: "S 9",
                        relation: "倒序",
                    }),
                    noteCase("S 43", "R2 D' r U2 r' D R2 U R' U R", {
                        name: "S 8",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("S 37", "L R' U L' U' R U2 L U2 L'", {
                        name: "S 1",
                        relation: "倒序",
                    }),
                    noteCase("S 42", "y R' U' R U' R U R D' R U R' D R' U2 R'", {
                        name: "S 6",
                        relation: "倒序",
                    }),
                    noteCase("S 47", "y2 R' U R U2 R' U R U' R D R' U2 R D' R'", {
                        name: "S 11",
                        relation: "倒序",
                    }),
                ],
            },
        ],
        chains: [
            ["S 44"],
            ["S 45"],
            ["S 48"],
            ["S 38"],
            ["S 41"],
            ["S 46"],
            ["S 39"],
            ["S 40"],
            ["S 43"],
            ["S 37"],
            ["S 42"],
            ["S 47"],
        ],
    },
    AS2: {
        rows: [
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("AS 19", "y' R U R' U' R2 U R U R' U' D R' U' R D' R", {
                        name: "S 7",
                        relation: "反手",
                    }),
                    noteCase("AS 22", "y' R U2 R D' R U' R' D R U R U' R U' R'", {
                        name: "S 9",
                        relation: "反手",
                    }),
                    noteCase("AS 21", "R' U' R U' R2 D' R U2 R' D R2", {
                        name: "S 10",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("AS 13", "y' R' U' R U2 R D R' U R D' R2 U2 R", {
                        name: "S 3",
                        relation: "反手",
                    }),
                    noteCase("AS 18", "R' U' R U R' U' R2 D r' U2 r D' R2 U2 R", {
                        name: "S 5",
                        relation: "反手",
                    }),
                    noteCase("AS 23", "y2 R' U2 R' D' R U2 R' D R U' R U' R' U2 R", {
                        name: "S 12",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("AS 16", "y R' U2 R' D' R U R' D R2 U' R' U2 R", {
                        name: "S 2",
                        relation: "反手",
                    }),
                    noteCase("AS 14", "R U2 R' U2 R U' R' L U' R U R' L'", {
                        name: "S 4",
                        relation: "反手",
                    }),
                    noteCase("AS 20", "R' U' R U' R2 D' r U2 r' D R2", {
                        name: "S 8",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("AS 15", "y2 L U2 L' U2 R' U L U' R L'", {
                        name: "S 1",
                        relation: "反手",
                    }),
                    noteCase("AS 17", "y' R U2 R D' R U' R' D R' U' R' U R' U R", {
                        name: "S 6",
                        relation: "反手",
                    }),
                    noteCase("AS 24", "y' R D R' U2 R D' R' U R' U' R U2 R' U' R", {
                        name: "S 11",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["AS 19"],
            ["AS 22"],
            ["AS 21"],
            ["AS 13"],
            ["AS 18"],
            ["AS 23"],
            ["AS 16"],
            ["AS 14"],
            ["AS 20"],
            ["AS 15"],
            ["AS 17"],
            ["AS 24"],
        ],
    },
    AS4: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("AS 44", "y2 R D' R U' R' D U' R' U R U R2 U' R' U R", {
                        name: "S 7",
                        relation: "倒轉",
                    }),
                    noteCase("AS 38", "y' L' R' U R U' L R' U' R U2 R' U2 R", {
                        name: "S 4",
                        relation: "倒轉",
                    }),
                    noteCase("AS 40", "y' R U2 R2 D' R U R' D R U2 R U' R'", {
                        name: "S 3",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("AS 37", "y R U2 R' U' R2 D R' U R D' R' U2 R'", {
                        name: "S 2",
                        relation: "倒轉",
                    }),
                    noteCase("AS 42", "y R U2 R2 D' r U2 r' D R2 U' R' U R U' R'", {
                        name: "S 5",
                        relation: "倒轉",
                    }),
                    noteCase("AS 47", "R2 D R' U2 R D' R2 U' R U' R'", {
                        name: "S 10",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("AS 45", "y2 R U2 R' U' R U' R D R' U2 R D' R' U2 R'", {
                        name: "S 12",
                        relation: "倒轉",
                    }),
                    noteCase("AS 46", "y R' U' R U' R U R D R' U' R D' R U2 R", {
                        name: "S 9",
                        relation: "倒轉",
                    }),
                    noteCase("AS 43", "R2 D r' U2 r D' R2 U' R U' R'", {
                        name: "S 8",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("AS 39", "L' R U' L U R' U2 L' U2 L", {
                        name: "S 1",
                        relation: "倒轉",
                    }),
                    noteCase("AS 41", "y' R U R' U R' U' R' D R' U' R D' R U2 R", {
                        name: "S 6",
                        relation: "倒轉",
                    }),
                    noteCase("AS 48", "y2 R U' R' U2 R U' R' U R' D' R U2 R' D R", {
                        name: "S 11",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["AS 44"],
            ["AS 46"],
            ["AS 47"],
            ["AS 40"],
            ["AS 42"],
            ["AS 45"],
            ["AS 37"],
            ["AS 38"],
            ["AS 43"],
            ["AS 39"],
            ["AS 41"],
            ["AS 48"],
        ],
    },
    S5: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("S 51", "y R U' R2 U2 D' R U R' U D R2 U R'"),
                    noteCase("S 53", "y2 R U R' U' L' U R U' L U' L' U R' U' L"),
                    noteCase("S 60", "y2 R' F R F' U R U R' U2 F R' F' R"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("S 50", "y' F U R' F R F' R U' R' U R U' R' F'"),
                    noteCase("S 52", "y R2 U2 R U' R' U R' U L' U R' U' L U' R'", {
                        name: "S 49",
                        relation: "倒序",
                    }),
                    noteCase("S 56", "y R U2 L' U R' U' L R U' R' U R U2 R'", {
                        name: "S 55",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("S 54", "y2 R' U2 R U R' U' L U' L' U2 R U L U2 L'"),
                    noteCase("S 49", "R' U' L U' R' U L' U R' U R' U' R U2 R2"),
                    noteCase("S 59", "y2 R' U2 L U' R U L' U R' U R", {
                        name: "S 57",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("S 55", "y' R' U2 R U R' U' R L U' R' U L' U2 R"),
                    noteCase("S 58", "y2 F U' R' U R U F' R U R2 U R2 U2 R'"),
                    noteCase("S 57", "R U R' U L' U R U' L U2 R'"),
                ],
            },
        ],
        chains: [
            ["S 51"],
            ["S 53"],
            ["S 60"],
            ["S 50"],
            ["S 49", "S 52"],
            ["S 55", "S 56"],
            ["S 54"],
            ["S 57", "S 59"],
            ["S 58"],
        ],
    },
    AS5: {
        rows: [
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("AS 60", "y' R' U R2 U2 D R' U' R U' D' R2 U' R", {
                        name: "S 51",
                        relation: "反手",
                    }),
                    noteCase("AS 53", "y L' U R U' L U L' U R' U' L U R U' R'", {
                        name: "S 53",
                        relation: "倒轉",
                    }),
                    noteCase("AS 51", "R' F R F' U2 R U' R' U' F R' F' R", {
                        name: "S 60",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("AS 58", "y F R U R' U' R U R' F R' F' R U' F'", {
                        name: "S 50",
                        relation: "倒轉",
                    }),
                    noteCase("AS 57", "y' R2 U2 R' U R U' R U' L U' R U L' U R", {
                        name: "S 52",
                        relation: "反手",
                    }),
                    noteCase("AS 55", "y' R' U2 L U' R U L' R' U R U' R' U2 R", {
                        name: "S 56",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("AS 54", "y2 R U2 R' U' R U L' U L U2 R' U' L' U2 L", {
                        name: "S 54",
                        relation: "反手",
                    }),
                    noteCase("AS 59", "R U L' U R U' L U' R U' R U R' U2 R2", {
                        name: "S 49",
                        relation: "反手",
                    }),
                    noteCase("AS 49", "y2 R U2 L' U R' U' L U' R U' R'", {
                        name: "S 59",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("AS 56", "y R U2 R' U' R U R' L' U R U' L U2 R'", {
                        name: "S 55",
                        relation: "反手",
                    }),
                    noteCase("AS 50", "y R U2 R2 U' R2 U' R' F U' R' U' R U F'", {
                        name: "S 58",
                        relation: "倒轉",
                    }),
                    noteCase("AS 52", "R' U' R U' L U' R' U L' U2 R", {
                        name: "S 57",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["AS 60"],
            ["AS 53"],
            ["AS 51"],
            ["AS 58"],
            ["AS 59", "AS 57"],
            ["AS 56", "AS 55"],
            ["AS 54"],
            ["AS 52", "AS 49"],
            ["AS 50"],
        ],
    },
    S6: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("S 61", "y R U R' U' R' U2 R U R' U R U' R U' R'"),
                    noteCase("S 64", "y R' U2 R U R' U R", {
                        name: "S 67",
                        relation: "倒序",
                    }),
                    noteCase("S 70", "y R' U' R U R U R' U' R' U R U R U' R'"),
                ],
            },
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("S 68", "y2 R' U2 R2 U2 R2 U' R2 U' R2 U R", {
                        name: "S 63",
                        relation: "倒序",
                    }),
                    noteCase("S 67", "y2 R U R' U R U2 R'"),
                    noteCase("S 72", "y R2 U R U' R U2 R U' R U2 R U' R U R2"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("S 63", "y2 R U R2 U' R2 U' R2 U2 R2 U2 R'"),
                    noteCase("S 65", "R' U' R U' R U R' U R U2 R' U' R' U R", {
                        name: "S 61",
                        relation: "倒序",
                    }),
                    noteCase("S 71", "y R' U2 R2 U R2 U R U' R U' R'"),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("S 62", "y2 R U R' U R U' R' U R' U' R2 U' R' U R' U R"),
                    noteCase("S 66", "y' R U R' U R' U' R2 U' R' U R' U' R U R' U R", {
                        name: "S 62",
                        relation: "倒序",
                    }),
                    noteCase("S 69", "y R U R' U' R' U2 R U R U' R' U R' U R"),
                ],
            },
        ],
        chains: [
            ["S 61", "S 65"],
            ["S 67", "S 64"],
            ["S 70"],
            ["S 63", "S 68"],
            ["S 72"],
            ["S 71"],
            ["S 62", "S 66"],
            ["S 69"],
        ],
    },
    AS6: {
        rows: [
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("AS 62", "y' R' U' R U R U2 R' U' R U' R' U R' U R", {
                        name: "S 61",
                        relation: "反手",
                    }),
                    noteCase("AS 66", "y' R U2 R' U' R U' R'", {
                        name: "S 64",
                        relation: "反手",
                    }),
                    noteCase("AS 69", "y' R U R' U' R' U' R U R U' R' U' R' U R", {
                        name: "S 70",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("AS 67", "y2 R U2 R2 U2 R2 U R2 U R2 U' R'", {
                        name: "S 68",
                        relation: "反手",
                    }),
                    noteCase("AS 68", "y2 R' U' R U' R' U2 R", {
                        name: "S 67",
                        relation: "反手",
                    }),
                    noteCase("AS 72", "y' R2 U' R' U R' U2 R' U R' U2 R' U R' U' R2", {
                        name: "S 72",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("AS 65", "y2 R' U' R2 U R2 U R2 U2 R2 U2 R", {
                        name: "S 63",
                        relation: "反手",
                    }),
                    noteCase("AS 63", "R U R' U R' U' R U' R' U2 R U R U' R'", {
                        name: "S 65",
                        relation: "反手",
                    }),
                    noteCase("AS 71", "y' R U2 R2 U' R2 U' R' U R' U R", {
                        name: "S 71",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("AS 61", "y2 R' U' R U' R' U R U' R U R2 U R U' R U' R'", {
                        name: "S 62",
                        relation: "反手",
                    }),
                    noteCase("AS 64", "y R' U' R U' R U R2 U R U' R U R' U' R U' R'", {
                        name: "S 66",
                        relation: "反手",
                    }),
                    noteCase("AS 70", "y' R' U' R U R U2 R' U' R' U R U' R U' R'", {
                        name: "S 69",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["AS 62", "AS 63"],
            ["AS 68", "AS 66"],
            ["AS 69"],
            ["AS 65", "AS 67"],
            ["AS 72"],
            ["AS 71"],
            ["AS 61", "AS 64"],
            ["AS 70"],
        ],
    },
    S2: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("S 15", "y' R2 D' R U2 R' D R U R U' R' U R U' R' U2 R", {
                        name: "S 16",
                        relation: "倒序",
                    }),
                    noteCase("S 17", "y F R' U R U F' R' U F U F' R"),
                    noteCase("S 24", "R2 D' R U' R' D R U' R U R' U R", {
                        name: "S 23",
                        relation: "倒序",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("S 16", "R U2 R' U' R U R' U' R U R D R' U2 R D' R2"),
                    noteCase("S 14", "y' R D R' U2 R D' R2 U R U2 R' U' R U' R' U' R", {
                        name: "S 13",
                        relation: "倒序",
                    }),
                    noteCase("S 20", "y2 R U' R' U' R U R D R' U2 R D' R2 U R U2 R'"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("S 18", "y F R' U2 R F' R' F U2 F' R"),
                    noteCase("S 13", "R U' R' U' R U' R' U2 R U R2 D' R U2 R' D R"),
                    noteCase("S 23", "y R U R' U R U' R D R' U' R D' R2"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("S 22", "R U R' U R U' R D R' U R D' R' U2 R'"),
                    noteCase("S 21", "y R' U2 R' D' R U R' D R U' R U R' U R", {
                        name: "S 22",
                        relation: "倒序",
                    }),
                    noteCase("S 19", "y R U R' U R U' R D R' U R r' U2 r D' R2"),
                ],
            },
        ],
        chains: [
            ["S 16", "S 15"],
            ["S 17"],
            ["S 23", "S 24"],
            ["S 13", "S 14"],
            ["S 20"],
            ["S 18"],
            ["S 22", "S 21"],
            ["S 19"],
        ],
    },
    AS1: {
        rows: [
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("AS 1", "y R2 D R' U2 R D' R' U' R' U R U' R' U R U2 R'", {
                        name: "S 15",
                        relation: "反手",
                    }),
                    noteCase("AS 6", "R' F U' F' U' R F U' R' U' R F'", {
                        name: "S 17",
                        relation: "倒轉",
                    }),
                    noteCase("AS 11", "R2 D R' U R D' R' U R' U' R U' R'", {
                        name: "S 24",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("AS 2", "R' U2 R U R' U' R U R' U' R' D' R U2 R' D R2", {
                        name: "S 16",
                        relation: "反手",
                    }),
                    noteCase("AS 4", "y R' D' R U2 R' D R2 U' R' U2 R U R' U R U R'", {
                        name: "S 14",
                        relation: "反手",
                    }),
                    noteCase("AS 8", "y2 R' U R U R' U' R' D' R U2 R' D R2 U' R' U2 R", {
                        name: "S 20",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("AS 5", "R' F U2 F' R F R' U2 R F'", {
                        name: "S 18",
                        relation: "倒轉",
                    }),
                    noteCase("AS 3", "R' U R U R' U R U2 R' U' R2 D R' U2 R D' R'", {
                        name: "S 13",
                        relation: "反手",
                    }),
                    noteCase("AS 12", "y' R' U' R U' R' U R' D' R U R' D R2", {
                        name: "S 23",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("AS 9", "R' U' R U' R' U R' D' R U' R' D R U2 R", {
                        name: "S 22",
                        relation: "反手",
                    }),
                    noteCase("AS 10", "y' R U2 R D R' U' R D' R' U R' U' R U' R'", {
                        name: "S 21",
                        relation: "反手",
                    }),
                    noteCase("AS 7", "y' R' U' R U' R' U R' D' R U' R' r U2 r' D R2", {
                        name: "S 19",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["AS 2", "AS 1"],
            ["AS 6"],
            ["AS 12", "AS 11"],
            ["AS 3", "AS 4"],
            ["AS 8"],
            ["AS 5"],
            ["AS 9", "AS 10"],
            ["AS 7"],
        ],
    },
    U6: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("U 61", "y' R U R' U R U2 R' U R U2 R' U' R U' R'"),
                    noteCase("U 62", "y R' U' R U' R' U2 R U' R' U2 R U R' U R", {
                        name: "U 61",
                        relation: "反手",
                    }),
                    noteCase("U 72", "y2 R U2 R' U' R U' R' L' U2 L U L' U L"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("U 63", "y2 R U2 R' U' R U' R' U' R U R' U R U2 R'"),
                    noteCase("U 68", "y R' U' R U' R U2 R2 U' R2 U' R2 U R", {
                        name: "U 67",
                        relation: "反手",
                    }),
                    noteCase("U 69", "y R' U' R U' R' U2 R2 U R' U R U2 R'", {
                        name: "U 70",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("U 65", "y2 R' U2 R U R' U R U R' U' R U' R' U2 R", {
                        name: "U 63",
                        relation: "反手",
                    }),
                    noteCase("U 67", "y' R U R' U R' U2 R2 U R2 U R2 U' R'"),
                    noteCase("U 70", "y' R U R' U R U2 R2 U' R U' R' U2 R"),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("U 64", "y2 R' U2 R2 U R2 U R U' R U R' U' R U' R'", {
                        name: "U 66",
                        relation: "反手",
                    }),
                    noteCase("U 66", "y2 R U2 R2 U' R2 U' R' U R' U' R U R' U R"),
                    noteCase("U 71", "y' R' U2 R U R' U R U2 R U2 R2 U' R2 U' R2 U2 R"),
                ],
            },
        ],
        chains: [
            ["U 61", "U 62"],
            ["U 72"],
            ["U 63", "U 65"],
            ["U 67", "U 68"],
            ["U 70", "U 69"],
            ["U 66", "U 64"],
            ["U 71"],
        ],
    },
    T6: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("T 61", "R' U' R U' R' U2 R U R' U2 R U R' U R", {
                        name: "T 62",
                        relation: "反手",
                    }),
                    noteCase("T 62", "R U R' U R U2 R' U' R U2 R' U' R U' R'", {
                        name: "U 61",
                        relation: "倒轉",
                    }),
                    noteCase("T 72", "y2 L' U' L U' L' U2 L R U R' U R U2 R'", {
                        name: "U 72",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("T 63", "R U R' U R U' R' U R' U' R2 U' R2 U2 R", {
                        name: "T 65",
                        relation: "反手",
                    }),
                    noteCase("T 68", "R U R2 U' R2 U' R2 U2 R U' R U' R'", {
                        name: "U 67",
                        relation: "倒轉",
                    }),
                    noteCase("T 69", "y R U2 R' U' R U' R2 U2 R U R' U R", {
                        name: "T 70",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("T 65", "R' U' R U' R' U R U' R U R2 U R2 U2 R'", {
                        name: "U 66",
                        relation: "倒轉",
                    }),
                    noteCase("T 67", "R' U' R2 U R2 U R2 U2 R' U R' U R", {
                        name: "T 68",
                        relation: "反手",
                    }),
                    noteCase("T 70", "y' R' U2 R U R' U R2 U2 R' U' R U' R'", {
                        name: "U 70",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("T 64", "y R U2 R' U' R U' R' U R U R' U R U2 R'", {
                        name: "U 63",
                        relation: "倒轉",
                    }),
                    noteCase("T 66", "y' R' U2 R U R' U R U' R' U' R U' R' U2 R", {
                        name: "T 64",
                        relation: "反手",
                    }),
                    noteCase("T 71", "y R' U2 R2 U R2 U R2 U2 R' U2 R' U' R U' R' U2 R", {
                        name: "U 71",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["T 62", "T 61"],
            ["T 72"],
            ["T 64", "T 66"],
            ["T 68", "T 67"],
            ["T 70", "T 69"],
            ["T 65", "T 63"],
            ["T 71"],
        ],
    },
    U4: {
        rows: [
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("U 38", "R U2 R' U' R U' R D' R U2 R' D R U2 R"),
                    noteCase("U 41", "y x' R2 D2 R' U2 R D2 R' U2 R' x"),
                    noteCase("U 46", "R U' R' U' R U' R' U R' D' R U R' D R2 U R'"),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("U 40", "R' U2 R U R' U R' D R' U2 R D' R' U2 R'", {
                        name: "U 38",
                        relation: "反手",
                    }),
                    noteCase("U 42", "y' x R2 D2 R U2 R' D2 R U2 R x'", {
                        name: "U 41",
                        relation: "反手",
                    }),
                    noteCase("U 45", "R' U R U R' U R U' R D R' U' R D' R2 U' R", {
                        name: "U 46",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("U 48", "y' R U2 R' U' R U' R D R' U R D' R' U' R'"),
                    noteCase("U 47", "y R' U2 R U R' U R' D' R U' R' D R U R", {
                        name: "U 48",
                        relation: "反手",
                    }),
                    noteCase("U 43", "y F R U' R' U R U R' U R U' R' F'"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("U 37", "y' R U R' U R U R' U2 R U' R2 D' R U' R' D R"),
                    noteCase("U 39", "y R' U' R U' R' U' R U2 R' U R2 D R' U R D' R'", {
                        name: "U 37",
                        relation: "反手",
                    }),
                    noteCase("U 44", "y' R U' R2 F R U R U' R2 F' R U' F' U F"),
                ],
            },
        ],
        chains: [
            ["U 38", "U 40"],
            ["U 41", "U 42"],
            ["U 46", "U 45"],
            ["U 48", "U 47"],
            ["U 43"],
            ["U 37", "U 39"],
            ["U 44"],
        ],
    },
    T4: {
        rows: [
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("T 38", "y R' U2 R' D' R U2 R' D R' U R' U R U2 R'", {
                        name: "U 38",
                        relation: "倒轉",
                    }),
                    noteCase("T 41", "x R' U2 R' D2 R U2 R' D2 R2 x'", {
                        name: "T 42",
                        relation: "反手",
                    }),
                    noteCase("T 46", "y2 R U R D R' U' R D' R' U R' U R U2 R'", {
                        name: "U 48",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("T 40", "y' R U2 R D R' U2 R D' R U' R U' R' U2 R", {
                        name: "T 38",
                        relation: "反手",
                    }),
                    noteCase("T 42", "x' R U2 R D2 R' U2 R D2 R2 x", {
                        name: "U 41",
                        relation: "倒轉",
                    }),
                    noteCase("T 45", "y2 R' U' R' D' R U R' D R U' R U' R' U2 R", {
                        name: "T 46",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("T 48", "y' R U' R2 D' R U' R' D R U' R U R' U R U R'", {
                        name: "U 46",
                        relation: "倒轉",
                    }),
                    noteCase("T 47", "y R' U R2 D R' U R D' R' U R' U' R U' R' U' R", {
                        name: "T 48",
                        relation: "反手",
                    }),
                    noteCase("T 43", "y' F R U R' U' R U' R' U' R U R' F'", {
                        name: "U 43",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("T 37", "y R' D' R U R' D R2 U R' U2 R U' R' U' R U' R'", {
                        name: "U 37",
                        relation: "倒轉",
                    }),
                    noteCase("T 39", "y' R D R' U' R D' R2 U' R U2 R' U R U R' U R", {
                        name: "T 37",
                        relation: "反手",
                    }),
                    noteCase("T 44", "y F' U' F U R' F R2 U R' U' R' F' R2 U R'", {
                        name: "U 44",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["T 38", "T 40"],
            ["T 42", "T 41"],
            ["T 48", "T 47"],
            ["T 46", "T 45"],
            ["T 43"],
            ["T 37", "T 39"],
            ["T 44"],
        ],
    },
    U3: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("U 25", "y R U' R2 U' R2 U R2 D' R2 U R2 U' R2 D R'"),
                    noteCase("U 27", "y' R' U R2 U R2 U' R2 D R2 U' R2 U R2 D' R", {
                        name: "U 25",
                        relation: "反手",
                    }),
                    noteCase("U 32", "y R U' R' U R U' L U L' U x' U2 R U2 R2 x"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("U 33", "y2 R' U' R U' R' U2 R U' R' U2 R' D' R U2 R' D R2", {
                        name: "U 34",
                        relation: "反手",
                    }),
                    noteCase("U 28", "y R U R' U R U2 R' U R2 D' r U2 r' D R U2 R"),
                    noteCase("U 30", "R' U' R F R2 D' R U R' D R2 U' F'"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("U 34", "y2 R U R' U R U2 R' U R U2 R D R' U2 R D' R2"),
                    noteCase("U 26", "y' R' U' R U' R' U2 R U' R2 D r' U2 r D' R' U2 R'", {
                        name: "U 28",
                        relation: "反手",
                    }),
                    noteCase("U 29", "F U R2 D' R U' R' D R2 F' R' U R", {
                        name: "U 30",
                        relation: "倒轉",
                    }),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("U 36", "R2 D R' U2 R D' R' U2 R' U' R U2 R' U' R U' R'", {
                        name: "U 34",
                        relation: "倒轉",
                    }),
                    noteCase("U 35", "R2 D' R U2 R' D R U2 R U R' U2 R U R' U R", {
                        name: "U 36",
                        relation: "反手",
                    }),
                    noteCase("U 31", "y2 R' U R U R' F' R U R' U' R' F R2 U' R' U2 R U' R' U2 R"),
                ],
            },
        ],
        chains: [
            ["U 25", "U 27"],
            ["U 32"],
            ["U 33", "U 34", "U 36", "U 35"],
            ["U 28", "U 26"],
            ["U 30", "U 29"],
            ["U 31"],
        ],
    },
    U5: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("U 49", "y R U' R' U' R U R D R' U R D' R2"),
                    noteCase("U 51", "y S' R' U' R S R' U F' U' F U R"),
                    noteCase("U 56", "y2 R' U' R U' R' L U' R U R' L' U2 R"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("U 59", "y' R' U R U R' U' R' D' R U' R' D R2", {
                        name: "U 49",
                        relation: "反手",
                    }),
                    noteCase("U 60", "y' R' U' F' U F U' R S' R' U R S", {
                        name: "U 51",
                        relation: "倒轉",
                    }),
                    noteCase("U 55", "y2 R U R' U R L' U R' U' R L U2 R'", {
                        name: "U 56",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("U 52", "y R2 D' R U R' D R U R U' R' U' R", {
                        name: "U 59",
                        relation: "倒轉",
                    }),
                    noteCase("U 57", "y' R2 D R' U' R D' R' U' R' U R U R'", {
                        name: "U 52",
                        relation: "反手",
                    }),
                    noteCase("U 54", "r U R' U' M U R U' R' F R U R' U' F'"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("U 50", "F R U R' U' R U R' U' F2 L' U' L U F"),
                    noteCase("U 58", "y2 F' U' L' U L F2 U R U' R' U R U' R' F'", {
                        name: "U 50",
                        relation: "倒轉",
                    }),
                    noteCase("U 53", "y F U R U2 R' U R U R' U R U2 R' U R U R' F'"),
                ],
            },
        ],
        chains: [
            ["U 49", "U 59", "U 52", "U 57"],
            ["U 51", "U 60"],
            ["U 56", "U 55"],
            ["U 54"],
            ["U 50", "U 58"],
            ["U 53"],
        ],
    },
    H3: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("H 25", "y' R' F R' F' R2 U R' U' R U' f R' f'"),
                    noteCase("H 32", "y' f R f' U R' U R U' R2 F R F' R", {
                        name: "H 25",
                        relation: "倒轉",
                    }),
                    noteCase("H 28", "y x' U' R U' R' U R' F2 R U' R U R' U x"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("H 30", "y R' U' R U' R' U2 R2 U2 L' U R' U' L U' R U' R'", {
                        name: "H 29",
                        relation: "反手",
                    }),
                    noteCase("H 31", "y R' U' F' U F R U' F U R U' R' U R U' R' F'", {
                        name: "H 26",
                        relation: "倒轉",
                    }),
                    otherSide("H 32", "y f R f' U R' U R U' R2 F R F' R"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("H 29", "y R U R' U R U2 R2 U2 L U' R U L' U R' U R"),
                    noteCase("H 26", "F R U R' U' R U R' U' F' U R' F' U' F U R"),
                    otherSide("H 25", "y R' F R' F' R2 U R' U' R U' f R' f'"),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("H 27", "F R U R' U' R U R' U' R U R' U' F'"),
                    otherSide("H 26", "y2 F R U R' U' R U R' U' F' U R' F' U' F U R"),
                    otherSide("H 31", "y' R' U' F' U F R U' F U R U' R' U R U' R' F'"),
                ],
            },
        ],
        chains: [
            ["H 25", "H 32"],
            ["H 28"],
            ["H 30", "H 29"],
            ["H 31", "H 26"],
            ["H 27"],
        ],
    },
    H4: {
        rows: [
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("H 34", "y' R' U' R U' R' U R U' R' U2 R", {
                        name: "H 35",
                        relation: "倒轉",
                    }),
                    noteCase("H 40", "y R U R' U R U' R' U R U' R' U R' U' R2 U' R' U R' U R"),
                    otherSide("H 33", "y R U R' U R U' R' U R U2 R'"),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("H 35", "y2 R' U2 R U R' U' R U R' U R", {
                        name: "H 36",
                        relation: "反手",
                    }),
                    noteCase("H 36", "y2 R U2 R' U' R U R' U' R U' R'", {
                        name: "H 33",
                        relation: "倒轉",
                    }),
                    noteCase("H 39", "y R U R' U R U2 R' U' R' U2 R U R' U R"),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("H 37", "R' U2 R U R' U R U R U R' U R U2 R'"),
                    noteCase("H 33", "y' R U R' U R U' R' U R U2 R'"),
                    otherSide("H 35", "R' U2 R U R' U' R U R' U R"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("H 38", "R U2 R' U' R U' R' U' R' U' R U' R' U2 R", {
                        name: "H 37",
                        relation: "反手",
                    }),
                    otherSide("H 34", "y R' U' R U' R' U R U' R' U2 R"),
                    otherSide("H 36", "R U2 R' U' R U R' U' R U' R'"),
                ],
            },
        ],
        chains: [
            ["H 34", "H 35", "H 36", "H 33"],
            ["H 40"],
            ["H 39"],
            ["H 37", "H 38"],
        ],
    },
    L5: {
        rows: [
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("L 50", "y' R U' R' U R U' R' U' R U R' U2 R' D' R U R' D R"),
                    noteCase("L 53", "y F R' F' r U' R' D' R U2 R' D R2 U' r'", {
                        name: "L 54",
                        relation: "倒轉",
                    }),
                    noteCase("L 58", "y2 F R U R' U' R2 x' U' R' U R' D' x"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("L 51", "y2 R' U R U' R' U R U R' U' R U2 R D R' U' R D' R'", {
                        name: "L 50",
                        relation: "反手",
                    }),
                    noteCase("L 49", "y' r U2 r2 F R F' r2 R' U2 r'"),
                    noteCase("L 56", "y2 R U' R' U R U R' U R U' R2 D' R U R' D R"),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("L 54", "y2 r U R2 D' R U2 R' D R U r' F R F'"),
                    noteCase("L 52", "y2 r U2 R r2 F R' F' r2 U2 r'", {
                        name: "L 49",
                        relation: "倒轉",
                    }),
                    noteCase("L 57", "y2 R U2 L' U R' U' L R U2 R'"),
                ],
            },
            {
                right: "F",
                says: "後面兩格同色",
                cases: [
                    noteCase("L 55", "y' R' U R U' R' U' R U' R' U R2 D R' U' R D' R'", {
                        name: "L 56",
                        relation: "反手",
                    }),
                    noteCase("L 60", "y' F U' R' U R D R' U R U D' F' R' U R"),
                    noteCase("L 59", "y' R' U2 L U' R U L' R' U2 R", {
                        name: "L 57",
                        relation: "反手",
                    }),
                ],
            },
        ],
        chains: [
            ["L 50", "L 51"],
            ["L 54", "L 53"],
            ["L 58"],
            ["L 49", "L 52"],
            ["L 56", "L 55"],
            ["L 57", "L 59"],
            ["L 60"],
        ],
    },
    L6: {
        rows: [
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("L 66", "R U R' U R U' R' U R U2 R2 U' R U' R' U2 R"),
                    noteCase("L 64", "R' U2 R U R' U R2 U2 R' U' R U R' U' R U' R'", {
                        name: "L 66",
                        relation: "倒轉",
                    }),
                    noteCase("L 71", "y R U R' U R U' R' U R U' R' U R U2 R'"),
                ],
            },
            {
                right: "R",
                says: "中間是前角對面色",
                cases: [
                    noteCase("L 63", "y' R U R' U R U2 R' U R' U' R U' R' U2 R", {
                        name: "L 67",
                        relation: "反手",
                    }),
                    noteCase("L 68", "y R U2 R' U' R U' R2 U2 R U R' U' R U R' U R", {
                        name: "L 64",
                        relation: "反手",
                    }),
                    noteCase("L 69", "y' R U2 R' U' R U' R' U2 R U R' U R U2 R'"),
                ],
            },
            {
                right: "B",
                says: "後面兩格同色",
                cases: [
                    noteCase("L 62", "y' R U2 R' U' R U' R' U R' U2 R U R' U R"),
                    noteCase("L 61", "y R' U' R U' R' U R U' R' U2 R2 U R' U R U2 R'", {
                        name: "L 68",
                        relation: "倒轉",
                    }),
                    noteCase("L 72", "y2 R U' R' L' U2 L U L' U L R U2 R'"),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("L 67", "y2 R' U' R U' R' U2 R U' R U R' U R U2 R'", {
                        name: "L 62",
                        relation: "倒轉",
                    }),
                    noteCase("L 65", "y2 R' U2 R U R' U R U' R U2 R' U' R U' R'", {
                        name: "L 62",
                        relation: "反手",
                    }),
                    noteCase("L 70", "y' R U R' U R U2 R' U2 R U2 R' U' R U' R'"),
                ],
            },
        ],
        chains: [
            ["L 66", "L 64", "L 68", "L 61"],
            ["L 71"],
            ["L 65", "L 62", "L 67", "L 63"],
            ["L 69"],
            ["L 72"],
            ["L 70"],
        ],
    },
    T3: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("T 26", "y2 R U R D R' U' R D' R' U2 R' U' R U' R'"),
                    noteCase("T 28", "y2 R' U' R' D' R U R' D R U2 R U R' U R", {
                        name: "T 26",
                        relation: "反手",
                    }),
                    noteCase("T 32", "y R' U' R2 U R' F' R U R' U' R' F R2 U' R' U' R' U R"),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("T 34", "y' R U R' U R U' R' U' L' U2 R U2 R' U2 L"),
                    noteCase("T 33", "y R' U' R U' R' U R U L U2 R' U2 R U2 L'", {
                        name: "T 34",
                        relation: "反手",
                    }),
                    noteCase("T 31", "y r U' r U2 R' F R U2 r2 F"),
                ],
            },
            {
                right: "F",
                says: "中間和前角同色",
                cases: [
                    noteCase("T 36", "L' U2 R U2 R' U2 L U R U R' U' R U' R'", {
                        name: "T 34",
                        relation: "倒轉",
                    }),
                    noteCase("T 27", "y R U' R' U2 L R U' R' U L'"),
                    noteCase("T 29", "y' F R U' R' U' R U2 R' U' F' R' U' R U' R' U2 R"),
                ],
            },
            {
                right: "B",
                says: "中間是前角對面色",
                cases: [
                    noteCase("T 35", "L U2 R' U2 R U2 L' U' R' U' R U R' U R", {
                        name: "T 36",
                        relation: "反手",
                    }),
                    noteCase("T 25", "y' R' U R U2 L' R' U R U' L", {
                        name: "T 27",
                        relation: "反手",
                    }),
                    noteCase("T 30", "y' R' U2 R U R' U R F U R U2 R' U R U R' F'", {
                        name: "T 29",
                        relation: "倒轉",
                    }),
                ],
            },
        ],
        chains: [
            ["T 26", "T 28"],
            ["T 32"],
            ["T 33", "T 34", "T 36", "T 35"],
            ["T 31"],
            ["T 27", "T 25"],
            ["T 29", "T 30"],
        ],
    },
    T5: {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("T 60", "R U R' U R U R2 D' r U2 r' D R2 U R'"),
                    noteCase("T 51", "R' U' R U' R' U' R2 D r' U2 r D' R2 U' R", {
                        name: "T 60",
                        relation: "反手",
                    }),
                    noteCase("T 53", "y r2 U R' U' r' F R F' U R' U' r' F R F'"),
                ],
            },
            {
                right: "R",
                says: "中間和前角同色",
                cases: [
                    noteCase("T 59", "y R U R' U' R2 D R' U2 R D' R2 U2 R U2 R'"),
                    noteCase("T 49", "y' R' U' R U R2 D' R U2 R' D R2 U2 R' U2 R", {
                        name: "T 59",
                        relation: "反手",
                    }),
                    noteCase("T 54", "y R2 F R U R' U' R' F' R' U' R2 U2 R U2 R"),
                ],
            },
            {
                right: "B",
                says: "中間是藍色",
                cases: [
                    noteCase("T 52", "y R U2 R' U2 R2 D R' U2 R D' R2 U R U' R'", {
                        name: "T 59",
                        relation: "倒轉",
                    }),
                    noteCase("T 50", "y' F U' R2 U R' U R U2 R2 U' R U2 R' F'"),
                    noteCase("T 56", "y' R' U R2 D r' U2 r D' R2 U' R", {
                        name: "T 55",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "F",
                says: "中間是綠色",
                cases: [
                    noteCase("T 57", "y' R' U2 R U2 R2 D' R U2 R' D R2 U' R' U R", {
                        name: "T 52",
                        relation: "反手",
                    }),
                    noteCase("T 58", "y' F R U2 R' U R2 U2 R' U' R U' R2 U F'", {
                        name: "T 50",
                        relation: "倒轉",
                    }),
                    noteCase("T 55", "y R U' R2 D' r U2 r' D R2 U R'"),
                ],
            },
        ],
        chains: [
            ["T 60", "T 51"],
            ["T 53"],
            ["T 49", "T 59", "T 52", "T 57"],
            ["T 54"],
            ["T 50", "T 58"],
            ["T 55", "T 56"],
        ],
    },
    "Pi 5": {
        rows: [
            {
                right: "L",
                says: "三格同色",
                cases: [
                    noteCase("Pi 51", "y2 (R2 D R' U2 R D') (R' U' R') U (R2 D R' U2 R D' R2)"),
                    noteCase("Pi 58", "(R2 D R' U2 R D' R2) U' R U (R D R' U2 R D' R2)", {
                        name: "Pi 51",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 54", "y (R' U' R' D') (R U R' D) (R U2 R' D') (R U2 R' D R2)"),
                ],
            },
            {
                right: "R",
                says: "中間是對面色",
                cases: [
                    noteCase("Pi 52", "y (R U R' U' R U) (R2 D' R U' R' D) R U' R U2 R'"),
                    noteCase("Pi 59", "y' (R' U' R U R' U') (R2 D R' U R D') R' U R' U2 R", {
                        name: "Pi 52",
                        relation: "反手",
                    }),
                    noteCase("Pi 53", "F U R' U' R2 U' R2 U2 R U2 R U R' F'"),
                ],
            },
            {
                right: "B",
                says: "中間和前角同色",
                cases: [
                    noteCase("Pi 57", "y2 R U2 R' U (R' D' R U R' D) R2 U' R' U R U' R'", {
                        name: "Pi 52",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 60", "y R U2 R' U' F' R U2 R' U' R U' R' F R U' R'"),
                    noteCase("Pi 56", "(R2 D' R U R' D) (R U R U') R' U R U R' U R"),
                ],
            },
            {
                right: "F",
                says: "中間是前角對面色",
                cases: [
                    noteCase("Pi 49", "y2 R' U2 R U' R D R' U' R D' R2 U R U' R' U R", {
                        name: "Pi 57",
                        relation: "反手",
                    }),
                    noteCase("Pi 50", "y' (R U R' F') (R U R' U) R U2' R' F U R U2' R'", {
                        name: "Pi 60",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 55", "(R2 D R' U' R D') (R' U' R' U) R U' R' U' R U' R'", {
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
    "Pi 6": {
        rows: [
            {
                right: "F",
                says: "中間和前角同色",
                cases: [
                    noteCase("Pi 61", "R U2 R2 U' R2 U' R2 U2 R"),
                    noteCase("Pi 68", "R' U2 R2 U R2 U R2 U2 R'", {
                        name: "Pi 61",
                        relation: "反手",
                    }),
                    noteCase("Pi 71", "y R U R' U R U2 R' U R U R' U R U2 R'"),
                ],
            },
            {
                right: "R",
                says: "後面兩格同色",
                cases: [
                    noteCase("Pi 63", "y' R U2 R' U2 R U' R' U2 R U' R' U2 R U R'"),
                    noteCase("Pi 62", "y' R' U2 R U R' U R2 U R' U R U2 R'"),
                    noteCase("Pi 70", "R' U' R U' R' U2 R U R' U' R U' R' U2 R", {
                        name: "Pi 69",
                        relation: "反手",
                    }),
                ],
            },
            {
                right: "L",
                says: "前面兩格同色",
                cases: [
                    noteCase("Pi 64", "y R' U2 R U2 R' U R U2 R' U R U2 R' U' R", {
                        name: "Pi 63",
                        relation: "反手",
                    }),
                    noteCase("Pi 67", "y R U2 R' U' R U' R2 U' R U' R' U2 R", {
                        name: "Pi 62",
                        relation: "反手",
                    }),
                    noteCase("Pi 69", "R U R' U R U2 R' U' R U R' U R U2 R'"),
                ],
            },
            {
                right: "B",
                says: "中間是前角對面色",
                cases: [
                    noteCase("Pi 66", "y2 R' U R U2 R' U' R U2 R' U' R U2 R' U2 R", {
                        name: "Pi 64",
                        relation: "倒轉",
                    }),
                    noteCase("Pi 65", "y2 R U' R' U2 R U R' U2 R U R' U2 R U2 R'", {
                        name: "Pi 66",
                        relation: "反手",
                    }),
                    noteCase("Pi 72", "F R U R' U' R U R' U' F' R U R' U' M' U R U' r'"),
                ],
            },
        ],
        chains: [
            ["Pi 61", "Pi 68"],
            ["Pi 71"],
            ["Pi 63", "Pi 64", "Pi 66", "Pi 65"],
            ["Pi 62", "Pi 67"],
            ["Pi 70", "Pi 69"],
            ["Pi 72"],
        ],
    },
};

const moves = (alg: string) => algTokens(alg).filter((move) => !/^[xyz]/.test(move)).join(" ").replaceAll("2'", "2");

export function noteOf(name: string): { group: string; note: GroupNote } | undefined {
    const found = Object.entries(zbllNotes).find(([, { chains }]) => chains.flat().includes(name));
    return found && { group: found[0], note: found[1] };
}

function solves(setup: string, alg: string): boolean {
    return LAST_TURNS.some((last) => {
        const colors = colorsAfter(`${setup} ${alg} ${last}`);
        return colors.every((color, i) => color === colors[i - (i % 9)]);
    });
}

function fromSetup(setup: string, alg: string): string {
    const bare = alg.replace(/^y[2']? /, "");
    return [alg, ...TURNS.map((turn) => `${turn} ${bare}`.trim())].find((turned) => solves(setup, turned)) ?? alg;
}

export function asInNote(section: AlgSection): AlgSection {
    const noted = zbllNotes[section.header]?.rows.flatMap((row) => row.cases).filter((c) => !c.otherSide) ?? [];
    const algorithms = section.algorithms.map((c) => {
        const same = isCase(c) && noted.find(({ name }) => name === c.name);
        if (!same) return c;
        const others = [c.alg, ...(c.alternatives ?? [])].filter((alg) => moves(alg) !== moves(same.alg));
        const setup = same.setup ?? invertAlg(same.alg);
        return { ...c, alg: same.alg, setup, alternatives: [...new Set(others.map((alg) => fromSetup(setup, alg)))] };
    });
    return { ...section, algorithms };
}
