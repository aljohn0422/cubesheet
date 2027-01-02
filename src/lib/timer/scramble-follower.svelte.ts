import { SOLVED } from "$lib/cube/faces";
import { findHold, HOLDS, type Hold } from "$lib/cube/orientation";
import { ScrambleTracker, type ScrambleProgress } from "$lib/smart-cube/scramble-tracker";
import { smartCube } from "$lib/smart-cube/session.svelte";
import { tabText } from "./pending";

export interface TurnMark {
    state: "done" | "half" | "wrong" | "";
    undo?: string;
}

const MAX_UNDO = 4;

const savedHold = tabText("cubesheet.timer.hold", () => localStorage);

function usualHold(): Hold {
    const saved = savedHold.read();
    return HOLDS.find(({ up, front }) => up + front === saved) ?? findHold("U", "F");
}

export function marksOf({ hold, started, done, half, undo }: ScrambleProgress): TurnMark[] {
    if (!hold || !started || undo.length > MAX_UNDO) return [];
    const next = done.indexOf(false);
    const wrongAt = undo.length === 0 ? -1 : next < 0 ? done.length - 1 : next;
    return done.map((isDone, i) =>
        i === wrongAt ? { state: "wrong", undo: undo[0] } : { state: isDone ? "done" : half[i] ? "half" : "" },
    );
}

export class ScrambleFollower {
    #scramble: string | null = null;
    #tracker: ScrambleTracker | null = null;
    #progress = $state.raw<ScrambleProgress | null>(null);

    get marks(): TurnMark[] {
        return smartCube.status === "connected" && this.#progress ? marksOf(this.#progress) : [];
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
        this.#progress = null;
    }
}
