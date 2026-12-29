import { stageStickers } from "$lib/case-presentation";
import { stickersAfter, turnStickers } from "$lib/cube/cube-state";
import { findHold } from "$lib/cube/orientation";
import type { Face } from "$lib/cube/orientation";
import type { Stage } from "$lib/data/types";

const YELLOW_UP_HOLDS = (["B", "R", "F", "L"] as const).map((front) => findHold("D", front).playerFace);
const LAST_TURNS = ["", "D", "D2", "D'"];
const ROTATIONS = ["", "x", "x2", "x'", "z", "z'"].flatMap((tip) => ["", "y", "y2", "y'"].map((spin) => `${tip} ${spin}`));

const goals = new Map<string, Set<string>>();

const look = (state: number[], paint: string) => state.map((facelet) => paint[facelet]).join("");

function goalsFor(paint: string): Set<string> {
    let set = goals.get(paint);
    if (!set) {
        set = new Set(LAST_TURNS.flatMap((last) => ROTATIONS.map((turn) => look(stickersAfter(`${last} ${turn}`.trim()), paint))));
        goals.set(paint, set);
    }
    return set;
}

export class CaseAttempt {
    readonly #start: number[];
    readonly #paint: string;
    readonly #goals: Set<string>;
    #states: number[][] = [];

    constructor(setup: string, stage: Stage) {
        this.#start = stickersAfter(setup);
        this.#paint = stageStickers(stage);
        this.#goals = goalsFor(this.#paint);
        this.restart();
    }

    restart() {
        this.#states = YELLOW_UP_HOLDS.map(() => this.#start);
    }

    turn(move: string): boolean {
        this.#states = this.#states.map((state, i) => turnStickers(state, YELLOW_UP_HOLDS[i][move[0] as Face] + move.slice(1)));
        return this.done;
    }

    get done(): boolean {
        return this.#states.some((state) => this.#goals.has(look(state, this.#paint)));
    }
}
