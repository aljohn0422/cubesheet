import { invertAlg, stickersAfter } from "$lib/cube/cube-state";
import { FACES, type Face } from "$lib/cube/orientation";
import type { AlgCase } from "./types";

export type Relation = "倒轉" | "反手" | "倒轉反手";

export interface NoteCase extends AlgCase {
    zbll: string;
    relation?: Relation;
}

export interface Family {
    label: string;
    cases: NoteCase[];
}

export interface GroupNote {
    families: Family[];
}

const TURNS = ["", "y", "y2", "y'"];
const YELLOW_UP = "x2";

const RIGHT_CORNER = 9;
const RIGHT_EDGE = 10;
const RIGHT_FAR_CORNER = 11;
const FRONT_CORNER = 18;
const FRONT_EDGE = 19;

export const LOOK_AT = [RIGHT_EDGE, FRONT_EDGE];
export const GUIDES = [RIGHT_CORNER, RIGHT_FAR_CORNER, FRONT_CORNER];

const OPPOSITE: Record<Face, Face> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };
const RIGHT_COLOR: Face = "L";
const FRONT_COLOR: Face = "B";

export const EDGE_COLORS: { face: Face; says: string }[] = [
    { face: RIGHT_COLOR, says: "同右角" },
    { face: OPPOSITE[RIGHT_COLOR], says: "右角對面" },
    { face: FRONT_COLOR, says: "同前角" },
    { face: OPPOSITE[FRONT_COLOR], says: "前角對面" },
];

function colorsAfter(setup: string): Face[] {
    return stickersAfter(`${YELLOW_UP} ${setup}`).map((sticker) => FACES[Math.floor(sticker / 9)]);
}

function sameColors(alg: string): string {
    const setups = TURNS.map((turn) => `${turn} ${invertAlg(alg)}`.trim());
    return setups.find((setup) => colorsAfter(setup)[RIGHT_CORNER] === RIGHT_COLOR) ?? setups[0];
}

export function edgesSeen(c: AlgCase): { right: Face; front: Face } {
    const colors = colorsAfter(c.setup ?? invertAlg(c.alg));
    return { right: colors[RIGHT_EDGE], front: colors[FRONT_EDGE] };
}

const family = (label: string, ...cases: [zbll: string, alg: string, relation?: Relation][]): Family => ({
    label,
    cases: cases.map(([zbll, alg, relation]) => ({
        name: relation ? `${label} ${relation}` : label,
        zbll,
        alg,
        relation,
        setup: sameColors(alg),
    })),
});

export const zbllNotes: Record<string, GroupNote> = {
    "Pi 5": {
        families: [
            family(
                "甲",
                ["Pi 52", "y (R U R' U' R U R2) (D' R U' R' D) (R U' R U2 R')"],
                ["Pi 57", "y2 (R U2 R' U R') (D' R U R' D) (R2 U' R' U R U' R')", "倒轉"],
                ["Pi 59", "y' (R' U' R U R' U' R2) (D R' U R D') (R' U R' U2 R)", "反手"],
                ["Pi 49", "y2 (R' U2 R U' R) (D R' U' R D') (R2 U R U' R' U R)", "倒轉反手"],
            ),
            family(
                "乙",
                ["Pi 51", "y2 R2 (D R' U2 R D') (R' U' R' U R2) (D R' U2 R D') R2"],
                ["Pi 58", "R2 (D R' U2 R D') (R2 U' R U R) (D R' U2 R D') R2", "倒轉"],
            ),
            family(
                "丙",
                ["Pi 60", "y (R U2 R' U') F' (R U2 R' U' R U' R') F (R U' R')"],
                ["Pi 50", "y' (R U R') F' (R U R' U R U2 R') F (U R U2 R')", "倒轉"],
            ),
            family(
                "丁",
                ["Pi 56", "R2 (D' R U R' D) (R U R U' R') (U R U R' U R)"],
                ["Pi 55", "R2 (D R' U' R D') (R' U' R' U R) (U' R' U' R U' R')", "反手"],
            ),
            family("戊", ["Pi 54", "y (R' U' R') (D' R U R' D) (R U2 R') (D' R U2 R' D) R2"]),
            family("己", ["Pi 53", "F (U R' U') (R2 U' R2) (U2 R U2) (R U R') F'"]),
        ],
    },
};

export const isSandwich = (moves: string[]) => moves[0][0] === "D" && moves.at(-1)![0] === "D";
