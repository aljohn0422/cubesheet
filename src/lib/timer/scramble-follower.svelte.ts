import { SOLVED } from "$lib/cube/faces";
import { findHold, HOLDS, type Hold } from "$lib/cube/orientation";
import { ScrambleTracker, type ScrambleProgress } from "$lib/smart-cube/scramble-tracker";
import { smartCube } from "$lib/smart-cube/session.svelte";
import { tabText } from "./pending";

export interface TurnMark {
    state: "done" | "half" | "wrong" | "";
    undo?: string;
}

export interface ScrambleMarks {
    turns: TurnMark[];
    at: number;
}

const MAX_UNDO = 4;

const savedHold = tabText("cubesheet.timer.hold", () => localStorage);

function usualHold(): Hold {
    const saved = savedHold.read();
    return HOLDS.find(({ up, front }) => up + front === saved) ?? findHold("U", "F");
}

export function marksOf({ hold, done, half, undo, finished }: ScrambleProgress): ScrambleMarks | null {
    if (!hold || undo.length > MAX_UNDO) return null;
    const next = done.indexOf(false);
    const at = finished ? -1 : next < 0 ? done.length - 1 : next;
    const turns = done.map((isDone, i): TurnMark => {
        if (i === at && undo.length > 0) return { state: "wrong", undo: undo[0] };
        return { state: isDone ? "done" : half[i] ? "half" : "" };
    });
    return { turns, at };
}

export class ScrambleFollower {
    #scramble: string | null = null;
    #tracker: ScrambleTracker | null = null;
    #progress = $state.raw<ScrambleProgress | null>(null);

    get marks(): ScrambleMarks | null {
        if (smartCube.status !== "connected" || !this.#progress) return null;
        if (!this.#progress.started && smartCube.facelets !== SOLVED) return null;
        return marksOf(this.#progress);
    }

    follow(scramble: string | null) {
        this.#scramble = scramble;
        this.#restart(true);
    }

    listen(): () => void {
        return smartCube.listen({
            onturn: ({ moves, facelets }, before) => this.turned(moves, before, facelets),
            onconnect: () => this.#restart(true),
        });
    }

    turned(moves: string[], before: string, after: string) {
        if (after === SOLVED) return this.#restart(true);
        if (!this.#tracker || moves.length === 0) return;
        if (!this.#tracker.progress.started && before !== SOLVED) this.#restart(false);
        for (const move of moves) this.#tracker.turn(move);
        this.#progress = this.#tracker.progress;
        const { finished, hold } = this.#progress;
        if (finished && hold) savedHold.write(hold.up + hold.front);
    }

    #restart(fromSolved: boolean) {
        this.#tracker = this.#scramble ? new ScrambleTracker(this.#scramble, fromSolved ? usualHold() : null) : null;
        this.#progress = this.#tracker?.progress ?? null;
    }
}
