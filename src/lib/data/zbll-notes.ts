import { algTokens } from "$lib/cube/alg-steps";
import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES, type Face } from "$lib/cube/orientation";
import type { AlgCase, AlgSection } from "./types";
import { isCase } from "./util";

export type Relation = "倒轉" | "反手";

export interface NoteCase extends AlgCase {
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

function sameColors(setup: string): string {
    const setups = TURNS.map((turn) => `${turn} ${setup}`.trim());
    return setups.find((setup) => colorsAfter(setup)[RIGHT_CORNER] === RIGHT_CORNER_COLOR) ?? setups[0];
}

export function edgesSeen(c: AlgCase): { right: Face; front: Face } {
    const colors = colorsAfter(c.setup ?? invertAlg(c.alg));
    return { right: colors[RIGHT_EDGE], front: colors[FRONT_EDGE] };
}

const noteCase = (name: string, alg: string, from?: NoteCase["from"]): NoteCase => ({ name, alg, from, setup: sameColors(invertAlg(alg)) });

export const zbllNotes: Record<string, GroupNote> = {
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
                    noteCase("Pi 70", "R U R' U' R' U2 R U R' U R2 U2 R'"),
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
                    noteCase("Pi 69", "R' U' R U R U2 R' U' R U' R2 U2 R", {
                        name: "Pi 70",
                        relation: "反手",
                    }),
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
                    noteCase("Pi 72", "R U R2 U' R2 U' R2 U2 R2 U' R' U R U2 R'"),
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

function solves(setup: string, alg: string): boolean {
    return ["", "U", "U2", "U'"].some((auf) => {
        const colors = colorsAfter(`${setup} ${alg} ${auf}`);
        return colors.every((color, i) => color === colors[i - (i % 9)]);
    });
}

function fromSetup(setup: string, alg: string): string {
    const bare = alg.replace(/^y[2']? /, "");
    return [alg, ...TURNS.map((turn) => `${turn} ${bare}`.trim())].find((turned) => solves(setup, turned)) ?? alg;
}

export function asInNote(section: AlgSection): AlgSection {
    const noted = zbllNotes[section.header]?.rows.flatMap((row) => row.cases) ?? [];
    const algorithms = section.algorithms.map((c) => {
        const same = isCase(c) && noted.find(({ name }) => name === c.name);
        if (!same) return c;
        const others = [c.alg, ...(c.alternatives ?? [])].filter((alg) => moves(alg) !== moves(same.alg));
        const setup = same.setup ?? invertAlg(same.alg);
        return { ...c, alg: same.alg, setup, alternatives: others.map((alg) => fromSetup(setup, alg)) };
    });
    return { ...section, algorithms };
}
