import { parseMove, signedQuarters, type FaceTurn } from "$lib/cube/moves";
import { FACES, HOLDS, type Face, type Hold } from "$lib/cube/orientation";

interface Step extends FaceTurn {
    token: number | null;
}

interface Candidate {
    hold: Hold;
    remaining: Step[];
}

export interface ScrambleProgress {
    hold: Hold | null;
    done: boolean[];
    half: boolean[];
    started: boolean;
    finished: boolean;
    offTrack: boolean;
    undo: string[];
    back: FaceTurn | null;
}

export const AXIS: Record<Face, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };
const SUFFIX = ["", "", "2", "'"];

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
    #laterStarts: { tracker: ScrambleTracker; turns: number }[] = [];
    #tokens: string[];
    #candidates!: Candidate[];
    #expected: Hold | null;
    #trusting = false;
    #hold: Hold | null = null;
    #started = false;
    #best!: Candidate;
    #cost!: number;

    constructor(scramble: string, expected: Hold | null = null) {
        this.#expected = expected;
        this.#tokens = scramble.split(/\s+/).filter(Boolean);
        this.restart();
    }

    restart() {
        this.#laterStarts = [];
        this.#hold = this.#expected;
        this.#trusting = this.#expected !== null;
        this.#started = false;
        const remaining = this.#tokens.map((token, i) => ({ ...parseMove(token), token: i }));
        this.#candidates = HOLDS.map((hold) => ({ hold, remaining }));
        this.#best = this.#candidates.find((c) => c.hold === this.#hold) ?? this.#candidates[0];
        this.#cost = cost(remaining);
    }

    get tokens(): string[] {
        return this.#tokens;
    }

    turn(move: string): boolean {
        if (this.#isFinished()) return false;
        if (this.#started) this.#laterStarts.push({ tracker: new ScrambleTracker(this.#tokens.join(" ")), turns: 0 });
        this.#laterStarts = this.#laterStarts.slice(1 - REMEMBERED_TURNS);
        for (const start of this.#laterStarts) {
            start.tracker.#follow(move);
            start.turns++;
        }
        const confirmed = this.#follow(move);
        return (this.#isOff() && this.#findNewStart()) || confirmed;
    }

    #findNewStart(): boolean {
        const found = this.#laterStarts.findIndex(
            ({ tracker, turns }) =>
                turns >= CLEAR_START &&
                tracker.#hold &&
                !tracker.#isOff() &&
                tracker.progress.done.filter(Boolean).length >= CLEAR_START,
        );
        if (found < 0) return false;
        const { tracker } = this.#laterStarts[found];
        this.#candidates = tracker.#candidates;
        this.#best = tracker.#best;
        this.#cost = tracker.#cost;
        this.#hold = tracker.#hold;
        this.#trusting = false;
        this.#laterStarts = this.#laterStarts.slice(found + 1);
        return true;
    }

    #follow(move: string): boolean {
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
        if (this.#trusting && !kept && !(leaders.length === 1 && this.#finishedBy(leaders[0]) >= this.#enough)) {
            this.#best = this.#candidates.find((c) => c.hold === this.#hold)!;
            return false;
        }
        if (!kept) this.#trusting = false;
        this.#best = kept ?? leaders[0];
        this.#hold = kept || leaders.length === 1 ? this.#best.hold : null;
        return this.#sureHold !== null && this.#cost < previousCost && !this.#isOff();
    }

    get #sureHold(): Hold | null {
        return this.#trusting || this.#finishedBy(this.#best) >= this.#enough ? this.#hold : null;
    }

    get #enough(): number {
        return Math.min(SURE_AFTER, this.#tokens.length);
    }

    #finishedBy({ remaining }: Candidate): number {
        const left = new Set(remaining.map((step) => step.token));
        return this.#tokens.filter((_, i) => !left.has(i)).length;
    }

    #isHalf({ token, quarters }: Step): boolean {
        return token !== null && this.#tokens[token].endsWith("2") && quarters !== 2;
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

    get #wayBack(): FaceTurn | null {
        const { hold, remaining } = this.#best;
        const move = remaining.map((step) => this.#undoFor(step)).find((undo) => undo !== null);
        if (!move) return null;
        const { face, quarters } = parseMove(move);
        return { face: FACES.find((own) => hold.playerFace[own] === face)!, quarters: signedQuarters(quarters) };
    }

    get progress(): ScrambleProgress {
        const left = new Set(this.#best.remaining.map((step) => step.token));
        const halves = new Set(this.#best.remaining.filter((step) => this.#isHalf(step)).map((step) => step.token));
        return {
            hold: this.#sureHold,
            done: this.#tokens.map((_, i) => !left.has(i)),
            half: this.#tokens.map((_, i) => halves.has(i)),
            started: this.#started,
            finished: this.#isFinished(),
            offTrack: this.#isOff(),
            undo: this.#sureHold
                ? this.#best.remaining
                      .map((step) => this.#undoFor(step))
                      .filter((move) => move !== null)
                : [],
            back: this.#wayBack,
        };
    }
}
