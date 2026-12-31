import {
    AXES,
    conjugate,
    faceAt,
    FACE_NORMALS,
    FACES,
    fromAxisAngle,
    multiply,
    normalize,
    rotate,
    type Face,
    type Quat,
    type Vec3,
} from "./orientation";
import { signedQuarters } from "./moves";

export interface Part {
    axis: Vec3;
    layers: number[];
    quarters: number;
}

export interface Step {
    tokens: number[];
    parts: Part[];
    needs: Map<Face, number>;
    startHold: Quat;
    turnHold: Quat;
}

interface Motion {
    axis: number;
    layers: number[];
    clockwise: number;
}

const MOTIONS: Record<string, Motion> = {
    R: { axis: 0, layers: [1], clockwise: -1 },
    L: { axis: 0, layers: [-1], clockwise: 1 },
    U: { axis: 1, layers: [1], clockwise: -1 },
    D: { axis: 1, layers: [-1], clockwise: 1 },
    F: { axis: 2, layers: [1], clockwise: -1 },
    B: { axis: 2, layers: [-1], clockwise: 1 },
    M: { axis: 0, layers: [0], clockwise: 1 },
    E: { axis: 1, layers: [0], clockwise: 1 },
    S: { axis: 2, layers: [0], clockwise: -1 },
    x: { axis: 0, layers: [-1, 0, 1], clockwise: -1 },
    y: { axis: 1, layers: [-1, 0, 1], clockwise: -1 },
    z: { axis: 2, layers: [-1, 0, 1], clockwise: -1 },
};
for (const face of FACES) {
    const { axis, layers, clockwise } = MOTIONS[face];
    MOTIONS[face.toLowerCase()] = { axis, layers: [...layers, 0], clockwise };
}

const words = (text: string) => text.split(/\s+/).filter(Boolean);
const bracketedTokens = (alg: string) => words(alg.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")"));
export const algTokens = (alg: string) => words(alg.replace(/[()]/g, ""));
export const turnTokens = (alg: string) => algTokens(alg).filter((move) => !/^[xyz]/.test(move));

export interface AlgGroup {
    moves: { text: string; index: number }[];
    bracketed: boolean;
}

export function algGroups(alg: string): AlgGroup[] {
    const groups: AlgGroup[] = [];
    let open = false;
    bracketedTokens(alg).forEach((token, index) => {
        const starts = token.startsWith("(");
        const move = { text: token.replace(/[()]/g, ""), index };
        if (open || (!starts && groups.at(-1)?.bracketed === false)) groups.at(-1)!.moves.push(move);
        else groups.push({ moves: [move], bracketed: starts });
        open = (open || starts) && !token.endsWith(")");
    });
    return groups;
}

export function readToken(token: string): { base: string; quarters: number } {
    const match = /^([URFDLBurfdlbMESxyz])(w?)(?:(\d?)('?)|(')(\d))$/.exec(token);
    if (!match) throw new Error(`Unknown move "${token}"`);
    const [, letter, wide, count, prime, primeFirst, countLast] = match;
    const quarters = signedQuarters(Number(count || countLast || 1));
    return { base: wide ? letter.toLowerCase() : letter, quarters: prime || primeFirst ? -quarters : quarters };
}

export function readPart(token: string): Part {
    const { base, quarters } = readToken(token);
    const { axis, layers, clockwise } = MOTIONS[base];
    return { axis: AXES[axis], layers, quarters: quarters * clockwise };
}

const scale = (v: Vec3, by: number) => v.map((part) => part * by) as Vec3;
const bodyAxis = (hold: Quat, axis: number) => rotate(conjugate(hold), AXES[axis]).map(Math.round) as Vec3;
const quarterTurn = (axis: Vec3, quarters: number) => fromAxisAngle(axis, (quarters * Math.PI) / 2);

export function facePart(face: Face, clockwise: number): Part {
    return { axis: FACE_NORMALS[face], layers: [1], quarters: -clockwise };
}

export function algSteps(alg: string, hold: Quat): Step[] {
    const steps: Step[] = [];
    let current = hold;
    let start = hold;
    let tokens: number[] = [];
    let parts: Part[] = [];

    algTokens(alg).forEach((token, index) => {
        const { base, quarters } = readToken(token);
        if (quarters === 0) return;
        const { axis, layers, clockwise } = MOTIONS[base];
        const angle = quarters * clockwise;
        const turnHold = current;
        const needs = new Map<Face, number>();
        const rotates = layers.includes(0);
        for (const side of [1, -1]) {
            const turned = (layers.includes(side) ? angle : 0) - (rotates ? angle : 0);
            if (turned === 0) continue;
            needs.set(faceAt(rotate(conjugate(current), scale(AXES[axis], side))), -turned * side);
        }
        if (rotates) current = normalize(multiply(quarterTurn(AXES[axis], angle), current));

        const previous = steps.at(-1);
        const joins =
            tokens.length === 0 &&
            needs.size === 1 &&
            !rotates &&
            previous?.needs.size === 1 &&
            previous.turnHold === turnHold &&
            previous.parts.at(-1)!.layers[0] === -layers[0] &&
            previous.parts.at(-1)!.axis.every((part, i) => part === bodyAxis(turnHold, axis)[i]);
        const part = {
            axis: bodyAxis(joins ? previous.startHold : start, axis),
            layers,
            quarters: angle,
        };
        if (joins) {
            previous.tokens.push(index);
            previous.parts.push(part);
            for (const [face, amount] of needs) previous.needs.set(face, amount);
            return;
        }
        tokens.push(index);
        parts.push(part);
        if (needs.size === 0) return;
        steps.push({ tokens, parts, needs, startHold: start, turnHold });
        tokens = [];
        parts = [];
        start = current;
    });
    return steps;
}

const WORDS: Record<string, [string, string, string]> = {
    R: ["右邊", "往上", "往下"],
    L: ["左邊", "往下", "往上"],
    U: ["上面", "往左", "往右"],
    D: ["下面", "往右", "往左"],
    F: ["前面", "往右轉", "往左轉"],
    B: ["後面", "往左轉", "往右轉"],
    M: ["左右中間那排", "往下", "往上"],
    E: ["上下中間那層", "往右", "往左"],
    S: ["前後中間那層", "往右轉", "往左轉"],
    x: ["整顆", "往上翻", "往下翻"],
    y: ["整顆", "往左轉", "往右轉"],
    z: ["整顆", "往右倒", "往左倒"],
};

export function moveWords(base: string, quarters: number): string {
    const wide = /[urfdlb]/.test(base);
    const [where, clockwise, back] = WORDS[wide ? base.toUpperCase() : base];
    return `${where}${wide ? "兩層" : ""}${Math.abs(quarters) === 2 ? "轉兩下" : quarters > 0 ? clockwise : back}`;
}
