import { algSteps, facePart, type Part, type Step } from "./alg-steps";
import { FACE_NORMALS, faceAt, findHold, HOLDS, rotate, type Face, type Hold, type Quat } from "./orientation";
import { parseMove } from "./scramble-tracker";

export type TurnResult = "right" | "finished" | "wrong" | "reversed" | "undone" | "back";

export interface FaceTurn {
    face: Face;
    quarters: number;
}

const SURE_AFTER = 3;
const OPPOSITE: Record<Face, Face> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };

const signed = (quarters: number) => {
    const rest = ((quarters % 4) + 4) % 4;
    return rest === 3 ? -1 : rest;
};

class Follower {
    readonly steps: Step[];
    at = 0;
    turned = new Map<Face, number>();
    extra: FaceTurn[] = [];
    mistakes = 0;
    turns = 0;
    #last: FaceTurn | null = null;

    constructor(
        alg: string,
        readonly hold: Hold,
    ) {
        this.steps = algSteps(alg, hold.quat);
    }

    get finished(): boolean {
        return this.at === this.steps.length;
    }

    get left(): FaceTurn[] {
        const needs = this.steps[this.at]?.needs ?? [];
        return [...needs]
            .map(([face, need]) => ({ face, quarters: signed(need - (this.turned.get(face) ?? 0)) }))
            .filter((turn) => turn.quarters !== 0);
    }

    turn(face: Face, direction: number): TurnResult {
        this.turns++;
        if (this.extra.length > 0) {
            const before = this.extra.length;
            this.#addExtra(face, direction);
            if (this.extra.length === 0) return "undone";
            return this.extra.length < before ? "undone" : "wrong";
        }

        const need = this.steps[this.at].needs.get(face);
        const before = this.turned.get(face) ?? 0;
        const after = before + direction;
        const fits = need !== undefined && (after === 0 || (Math.abs(need) === 2 ? Math.abs(after) <= 2 : after === need));
        if (fits) {
            this.turned.set(face, after);
            if (after === 0) return "back";
            this.#last = { face, quarters: direction };
            if (this.left.length > 0) return "right";
            this.at++;
            this.turned.clear();
            return this.finished ? "finished" : "right";
        }

        this.#addExtra(face, direction);
        const last = this.#last;
        if (this.turned.size === 0 && last?.face === face && last.quarters === -direction) return "back";
        this.mistakes++;
        return need === -direction && before === 0 ? "reversed" : "wrong";
    }

    #addExtra(face: Face, direction: number) {
        for (let i = this.extra.length - 1; i >= 0; i--) {
            const turn = this.extra[i];
            if (turn.face === face) {
                const quarters = signed(turn.quarters + direction);
                if (quarters === 0) this.extra.splice(i, 1);
                else this.extra[i] = { face, quarters };
                return;
            }
            if (turn.face !== OPPOSITE[face]) break;
        }
        this.extra.push({ face, quarters: direction });
    }
}

export class AlgPractice {
    #alg: string;
    #hold: Hold;
    #followers!: Follower[];
    #main!: Follower;
    #streak = 0;
    #times = 0;

    constructor(alg: string, front: Face = "B", up: Face = "D") {
        this.#alg = alg;
        this.#hold = findHold(up, front);
        this.restart();
    }

    restart() {
        this.#followers = HOLDS.map((hold) => new Follower(this.#alg, hold));
        this.#main = this.#followers.find(({ hold }) => hold === this.#hold)!;
    }

    useHold(up: Face, front: Face) {
        this.#hold = findHold(up, front);
        this.restart();
    }

    turn(move: string): TurnResult {
        const { face, quarters } = parseMove(move);
        const direction = quarters === 3 ? -1 : 1;
        let result: TurnResult = "right";
        for (let i = 0; i < (quarters === 2 ? 2 : 1); i++) result = this.#quarter(face, direction);
        return result;
    }

    #quarter(face: Face, direction: number): TurnResult {
        let result: TurnResult = "right";
        for (const follower of this.#followers) {
            if (follower.finished) continue;
            const own = follower.turn(face, direction);
            if (follower === this.#main) result = own;
        }
        if (this.#main.extra.length > 0) {
            const better = this.#followers.find(
                (other) => other.mistakes === 0 && other.extra.length === 0 && other.turns >= SURE_AFTER,
            );
            if (better) {
                this.#main = better;
                this.#hold = better.hold;
                result = better.finished ? "finished" : "right";
            }
        }
        if (result === "finished") {
            this.#times++;
            this.#streak = this.#main.mistakes === 0 ? this.#streak + 1 : 0;
            this.restart();
        }
        return result;
    }

    get hold(): Hold {
        return this.#hold;
    }

    get times(): number {
        return this.#times;
    }

    get streak(): number {
        return this.#streak;
    }

    get step(): Step {
        return this.#main.steps[this.#main.at];
    }

    get started(): boolean {
        return this.#main.at > 0 || this.#main.turned.size > 0 || this.#main.extra.length > 0;
    }

    get undo(): FaceTurn[] {
        return this.#main.extra.map(({ face, quarters }) => ({ face, quarters: signed(-quarters) })).reverse();
    }

    get insideSlice(): boolean {
        return this.#main.turned.size > 0 && this.step.needs.size > 1 && this.step.tokens.length === 1;
    }

    get left(): FaceTurn[] | null {
        return this.#main.turned.size > 0 && !this.insideSlice ? this.#main.left : null;
    }

    get view(): Quat {
        return this.undo.length > 0 || this.#main.turned.size > 0 ? this.step.turnHold : this.step.startHold;
    }

    get demonstration(): Part[] {
        const undo = this.undo;
        if (undo.length > 0) return [facePart(undo[0].face, undo[0].quarters)];
        if (this.insideSlice) return [];
        return this.left?.map(({ face, quarters }) => facePart(face, quarters)) ?? this.step.parts;
    }

    playerFace(face: Face): Face {
        return faceAt(rotate(this.step.turnHold, FACE_NORMALS[face]));
    }
}
