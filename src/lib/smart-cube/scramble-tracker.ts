import { HOLDS, type Face, type Hold } from "./orientation";

interface Step {
    face: Face;
    quarters: number;
    token: number | null;
}

interface Candidate {
    hold: Hold;
    remaining: Step[];
}

export interface ScrambleProgress {
    hold: Hold | null;
    done: boolean[];
    started: boolean;
    finished: boolean;
    offTrack: boolean;
    undo: string[];
}

const AXIS: Record<Face, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
const SUFFIX = ["", "", "2", "'"];

export function parseMove(move: string): { face: Face; quarters: number } {
    return { face: move[0] as Face, quarters: move.endsWith("'") ? 3 : move.endsWith("2") ? 2 : 1 };
}

const cost = (steps: Step[]) => steps.reduce((sum, step) => sum + (step.quarters === 2 ? 2 : 1), 0);

function afterTurn(remaining: Step[], face: Face, quarters: number): Step[] {
    for (let i = 0; i < remaining.length && AXIS[remaining[i].face] === AXIS[face]; i++) {
        if (remaining[i].face !== face) continue;
        const left = (remaining[i].quarters - quarters + 4) % 4;
        const rest = left === 0 ? [] : [{ ...remaining[i], quarters: left }];
        return [...remaining.slice(0, i), ...rest, ...remaining.slice(i + 1)];
    }
    return [{ face, quarters: (4 - quarters) % 4, token: null }, ...remaining];
}

export class ScrambleTracker {
    #tokens: string[];
    #candidates: Candidate[];
    #hold: Hold | null = null;
    #started = false;
    #best: Candidate;
    #cost: number;

    constructor(scramble: string) {
        this.#tokens = scramble.split(/\s+/).filter(Boolean);
        const remaining = this.#tokens.map((token, i) => ({ ...parseMove(token), token: i }));
        this.#candidates = HOLDS.map((hold) => ({ hold, remaining }));
        this.#best = this.#candidates[0];
        this.#cost = cost(remaining);
    }

    get tokens(): string[] {
        return this.#tokens;
    }

    turn(move: string): { confirmed: boolean } {
        if (this.#isFinished()) return { confirmed: false };
        this.#started = true;
        const { face, quarters } = parseMove(move);
        this.#candidates = this.#candidates.map(({ hold, remaining }) => ({
            hold,
            remaining: afterTurn(remaining, hold.playerFace[face], quarters),
        }));

        const previousCost = this.#cost;
        this.#cost = Math.min(...this.#candidates.map((c) => cost(c.remaining)));
        const leaders = this.#candidates.filter((c) => cost(c.remaining) === this.#cost);
        const kept = leaders.find((c) => c.hold === this.#hold);
        this.#best = kept ?? leaders[0];
        this.#hold = kept || leaders.length === 1 ? this.#best.hold : null;
        return { confirmed: this.#hold !== null && this.#cost < previousCost && !this.#isOff() };
    }

    #isFinished(): boolean {
        return this.#started && this.#best.remaining.length === 0;
    }

    #isOff(): boolean {
        return this.#best.remaining.some((step) => this.#undoFor(step) !== null);
    }

    #undoFor(step: Step): string | null {
        if (step.token === null) return step.face + SUFFIX[step.quarters];
        const token = this.#tokens[step.token];
        const turnedBackwards = step.quarters === 2 && !token.endsWith("2");
        return turnedBackwards ? token : null;
    }

    get progress(): ScrambleProgress {
        const left = new Set(this.#best.remaining.map((step) => step.token));
        return {
            hold: this.#hold,
            done: this.#tokens.map((_, i) => !left.has(i)),
            started: this.#started,
            finished: this.#isFinished(),
            offTrack: this.#isOff(),
            undo: this.#hold
                ? this.#best.remaining
                      .map((step) => this.#undoFor(step))
                      .filter((move) => move !== null)
                : [],
        };
    }
}
