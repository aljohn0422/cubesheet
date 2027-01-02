import { stickersAfter } from "$lib/cube/cube-state";
import { parseMove, signedQuarters } from "$lib/cube/moves";
import { FACES, type Face } from "$lib/cube/orientation";
import { AXIS } from "$lib/smart-cube/scramble-tracker";
import type { Answer } from "./solver";

export interface MadeTurn {
    move: string;
    at: number;
}

interface OwnTurn {
    face: Face;
    quarters: number;
    at: number;
}

interface Step {
    text: string;
    at: number;
}

export interface Difference {
    at: number;
    made: string;
    read: string;
}

const WOBBLE_MS = 150;

type Slots = Record<Face, Face>;
const CYCLES: Record<string, Face[]> = { x: ["F", "U", "B", "D"], y: ["F", "L", "B", "R"], z: ["U", "R", "D", "L"] };

export function turnedCube(slots: Slots, rotation: string): Slots {
    const cycle = CYCLES[rotation[0]];
    const quarters = parseMove(rotation).quarters;
    const next = { ...slots };
    cycle.forEach((face, i) => (next[cycle[(i + quarters + 4) % 4]] = slots[face]));
    return next;
}

const WIDE: Record<string, [layer: Face, rotation: string, way: number]> = {
    r: ["L", "x", 1],
    l: ["R", "x", -1],
    u: ["D", "y", 1],
    d: ["U", "y", -1],
    f: ["B", "z", 1],
    b: ["F", "z", -1],
};
const SLICES: Record<string, [against: Face, along: Face, rotation: string, way: number]> = {
    M: ["L", "R", "x", -1],
    E: ["D", "U", "y", -1],
    S: ["F", "B", "z", 1],
};
const about = (axis: string, quarters: number) => axis + (quarters === 2 ? "2" : quarters < 0 ? "'" : "");

export function ownTurns({ hold = "", solution = [], times = [] }: Answer): OwnTurn[] {
    let slots = Object.fromEntries(FACES.map((face) => [face, face])) as Slots;
    for (const rotation of hold.split(" ").filter(Boolean)) slots = turnedCube(slots, rotation);
    return solution.flatMap((word, i) => {
        if (word[0] in CYCLES) {
            slots = turnedCube(slots, word);
            return [];
        }
        const at = (times[i] ?? 0) * 1000;
        const { face, quarters } = parseMove(word);
        const held = slots;
        if (word[0] in WIDE) {
            const [layer, axis, way] = WIDE[word[0]];
            slots = turnedCube(slots, about(axis, signedQuarters(way * quarters)));
            return [{ face: held[layer], quarters, at }];
        }
        if (word[0] in SLICES) {
            const [against, along, axis, way] = SLICES[word[0]];
            slots = turnedCube(slots, about(axis, signedQuarters(way * quarters)));
            return [
                { face: held[against], quarters: signedQuarters(-quarters), at },
                { face: held[along], quarters, at },
            ];
        }
        return [{ face: slots[face], quarters, at }];
    });
}

const isWobble = (turn: OwnTurn, next?: OwnTurn) => next?.face === turn.face && next.quarters === -turn.quarters && next.at - turn.at < WOBBLE_MS;

const written = (face: Face, quarters: number) => (quarters ? face + (quarters === 2 ? "2" : quarters < 0 ? "'" : "") : `${face} ${face}'`);

function steps(turns: OwnTurn[]): Step[] {
    const out: Step[] = [];
    for (let from = 0; from < turns.length; ) {
        let to = from;
        while (to < turns.length && AXIS[turns[to].face] === AXIS[turns[from].face]) to++;
        const together = turns.slice(from, to);
        for (const face of FACES) {
            const own = together.filter((turn) => turn.face === face);
            if (!own.length) continue;
            const quarters = signedQuarters(own.reduce((sum, turn) => sum + turn.quarters, 0));
            out.push({ text: written(face, quarters), at: own[0].at });
        }
        from = to;
    }
    return out;
}

const SOLVED = [...FACES].map((face) => face.repeat(9)).join("");
const stateAfter = (facelets: string, moves: string[]) =>
    stickersAfter(moves.join(" "))
        .map((from) => facelets[from])
        .join("");

export function lastTurnLost(facelets: string, turns: MadeTurn[]): string | null {
    const end = stateAfter(facelets, turns.map(({ move }) => move));
    if (end === SOLVED) return null;
    return FACES.flatMap((face) => [face, `${face}'`, `${face}2`]).find((move) => stateAfter(end, [move]) === SOLVED) ?? null;
}

interface Comparison {
    steps: number;
    off: number;
    differences: Difference[];
}

export function compare(turns: MadeTurn[], answer: Answer): Comparison {
    const read = steps(ownTurns(answer));
    let kept: OwnTurn[] = turns.map(({ move, at }) => ({ ...parseMove(move), at }));
    let best = aligned(steps(kept), read);
    for (let i = 0; i < kept.length; ) {
        const without = isWobble(kept[i], kept[i + 1]) ? kept.toSpliced(i, 2) : kept;
        const next = without === kept ? best : aligned(steps(without), read);
        if (next.off < best.off) [kept, best] = [without, next];
        else i++;
    }
    return best;
}

function aligned(made: Step[], read: Step[]): Comparison {
    const common = Array.from({ length: made.length + 1 }, () => new Array<number>(read.length + 1).fill(0));
    for (let i = made.length - 1; i >= 0; i--)
        for (let j = read.length - 1; j >= 0; j--)
            common[i][j] = made[i].text === read[j].text ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1]);

    const differences: Difference[] = [];
    let missed: Step[] = [];
    let added: Step[] = [];
    const settle = () => {
        for (let k = 0; k < Math.max(missed.length, added.length); k++)
            differences.push({ at: Math.round((missed[k] ?? added[k]).at), made: missed[k]?.text ?? "", read: added[k]?.text ?? "" });
        missed = [];
        added = [];
    };
    let [i, j] = [0, 0];
    while (i < made.length || j < read.length) {
        if (i < made.length && j < read.length && made[i].text === read[j].text) {
            settle();
            i++;
            j++;
        } else if (j === read.length || (i < made.length && common[i + 1][j] >= common[i][j + 1])) missed.push(made[i++]);
        else added.push(read[j++]);
    }
    settle();
    return { steps: made.length, off: differences.length, differences };
}
