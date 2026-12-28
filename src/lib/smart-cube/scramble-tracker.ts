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

const REMEMBERED_TURNS = 40;
const CLEAR_START = 5;
const SURE_AFTER = 3;

export class ScrambleTracker {
    #scramble: string;
    #recent: string[] = [];
    #tokens: string[];
    #candidates!: Candidate[];
    #hold: Hold | null = null;
    #started = false;
    #best!: Candidate;
    #cost!: number;

    constructor(scramble: string) {
        this.#scramble = scramble;
        this.#tokens = scramble.split(/\s+/).filter(Boolean);
        this.restart();
    }

    restart() {
        this.#recent = [];
        this.#hold = null;
        this.#started = false;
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
        this.#recent = [...this.#recent, move].slice(-REMEMBERED_TURNS);
        const result = this.#follow(move);
        return this.#isOff() && this.#findNewStart() ? { confirmed: true } : result;
    }

    #findNewStart(): boolean {
        for (let start = 1; start <= this.#recent.length - CLEAR_START; start++) {
            const turns = this.#recent.slice(start);
            const fresh = new ScrambleTracker(this.#scramble);
            for (const turn of turns) fresh.#follow(turn);
            if (!fresh.#hold || fresh.#isOff()) continue;
            if (fresh.progress.done.filter(Boolean).length < CLEAR_START) continue;
            this.#candidates = fresh.#candidates;
            this.#best = fresh.#best;
            this.#cost = fresh.#cost;
            this.#hold = fresh.#hold;
            this.#recent = turns;
            return true;
        }
        return false;
    }

    #follow(move: string): { confirmed: boolean } {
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
        return { confirmed: this.#sureHold !== null && this.#cost < previousCost && !this.#isOff() };
    }

    get #sureHold(): Hold | null {
        const left = new Set(this.#best.remaining.map((step) => step.token));
        const finished = this.#tokens.filter((_, i) => !left.has(i)).length;
        return finished >= Math.min(SURE_AFTER, this.#tokens.length) ? this.#hold : null;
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
            hold: this.#sureHold,
            done: this.#tokens.map((_, i) => !left.has(i)),
            started: this.#started,
            finished: this.#isFinished(),
            offTrack: this.#isOff(),
            undo: this.#sureHold
                ? this.#best.remaining
                      .map((step) => this.#undoFor(step))
                      .filter((move) => move !== null)
                : [],
        };
    }
}
