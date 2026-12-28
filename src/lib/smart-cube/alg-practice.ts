import { algSteps, facePart, type Part, type Step } from "$lib/cube/alg-steps";
import { parseMove, signedQuarters, type FaceTurn } from "$lib/cube/moves";
import { FACE_NORMALS, faceAt, findHold, rotate, type Face, type Quat } from "$lib/cube/orientation";
import { AXIS } from "./scramble-tracker";

export type TurnResult = "right" | "finished" | "wrong" | "reversed" | "undone" | "back";
export type Mistake = "wrong" | "reversed" | "lost";
export type Heard = "right" | "wrong" | "finished";

const PRACTICE_HOLD = findHold("D", "B");
const MAX_UNDO = 4;

export class AlgPractice {
    readonly #steps: Step[];
    #at = 0;
    #turned = new Map<Face, number>();
    #extra: FaceTurn[] = [];
    #last: FaceTurn | null = null;
    #mistake: "wrong" | "reversed" | null = null;

    constructor(alg: string) {
        this.#steps = algSteps(alg, PRACTICE_HOLD.quat);
    }

    restart() {
        this.#at = 0;
        this.#turned.clear();
        this.#extra = [];
        this.#last = null;
        this.#mistake = null;
    }

    receive(moves: string[], solved: boolean): { heard: Heard | null; redraw: boolean } {
        const strayed = this.#extra.length > 0;
        const warned = this.#mistake !== null;
        const results = moves.map((move) => this.turn(move));
        if (moves.length > 0 && solved && this.#extra.length > 0) this.restart();
        return {
            heard: this.#heard(results.at(-1), warned),
            redraw: !this.insideSlice || this.#extra.length > 0 || strayed,
        };
    }

    #heard(last: TurnResult | undefined, warned: boolean): Heard | null {
        if (this.#mistake) return warned ? null : "wrong";
        if (last === "finished") return "finished";
        return last === "right" || last === "undone" ? "right" : null;
    }

    turn(move: string): TurnResult {
        const { face, quarters } = parseMove(move);
        const turns = signedQuarters(quarters);
        let result: TurnResult = "right";
        for (let i = 0; i < Math.abs(turns); i++) result = this.#quarter(face, Math.sign(turns));
        return result;
    }

    #quarter(face: Face, direction: number): TurnResult {
        const result = this.#judge(face, direction);
        if (result === "finished") this.restart();
        if (result === "back" || this.#extra.length === 0) this.#mistake = null;
        else if (result === "wrong" || result === "reversed") this.#mistake ??= result;
        return result;
    }

    #judge(face: Face, direction: number): TurnResult {
        if (this.#extra.length > 0) {
            const before = this.#extraTurns;
            this.#addExtra(face, direction);
            return this.#extraTurns < before ? "undone" : "wrong";
        }

        const need = this.step.needs.get(face);
        const before = this.#turned.get(face) ?? 0;
        const after = before + direction;
        const fits = need !== undefined && (after === 0 || (Math.abs(need) === 2 ? Math.abs(after) <= 2 : after === need));
        if (fits) {
            this.#turned.set(face, after);
            if (after === 0) return "back";
            this.#last = { face, quarters: direction };
            if (this.#remaining.length > 0) return "right";
            this.#at++;
            this.#turned.clear();
            return this.#at === this.#steps.length ? "finished" : "right";
        }

        this.#addExtra(face, direction);
        const last = this.#last;
        if (this.#turned.size === 0 && last?.face === face && last.quarters === -direction) return "back";
        return need === -direction && before === 0 ? "reversed" : "wrong";
    }

    get #extraTurns(): number {
        return this.#extra.reduce((sum, { quarters }) => sum + Math.abs(quarters), 0);
    }

    #addExtra(face: Face, direction: number) {
        for (let i = this.#extra.length - 1; i >= 0; i--) {
            const turn = this.#extra[i];
            if (turn.face === face) {
                const quarters = signedQuarters(turn.quarters + direction);
                if (quarters === 0) this.#extra.splice(i, 1);
                else this.#extra[i] = { face, quarters };
                return;
            }
            if (AXIS[turn.face] !== AXIS[face]) break;
        }
        this.#extra.push({ face, quarters: direction });
    }

    get #remaining(): FaceTurn[] {
        return [...this.step.needs]
            .map(([face, need]) => ({ face, quarters: signedQuarters(need - (this.#turned.get(face) ?? 0)) }))
            .filter((turn) => turn.quarters !== 0);
    }

    get step(): Step {
        return this.#steps[this.#at];
    }

    get undo(): FaceTurn[] {
        return this.#extra.map(({ face, quarters }) => ({ face, quarters: signedQuarters(-quarters) })).reverse();
    }

    get mistake(): Mistake | null {
        return this.#mistake && this.#extra.length > MAX_UNDO ? "lost" : this.#mistake;
    }

    get insideSlice(): boolean {
        return this.#turned.size > 0 && this.step.needs.size > 1 && this.step.tokens.length === 1;
    }

    get left(): FaceTurn[] | null {
        return this.#turned.size > 0 && !this.insideSlice ? this.#remaining : null;
    }

    get view(): Quat {
        return this.#extra.length > 0 || this.#turned.size > 0 ? this.step.turnHold : this.step.startHold;
    }

    get demonstration(): Part[] {
        if (this.#extra.length > MAX_UNDO) return [];
        const undo = this.undo;
        if (undo.length > 0) return [facePart(undo[0].face, undo[0].quarters)];
        if (this.#turned.size === 0) return this.step.parts;
        return this.#remaining.map(({ face, quarters }) => facePart(face, quarters));
    }

    playerFace(face: Face): Face {
        return faceAt(rotate(this.step.turnHold, FACE_NORMALS[face]));
    }
}
