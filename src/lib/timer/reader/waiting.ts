export type Mark = { type: "start"; at: number; scramble?: string } | { type: "stop"; at: number; scramble: string; solve: number } | { type: "cancel" };
type Timed = { at: number };

const TAIL = 25;
const MOST_AT_REST = 50;
const MOST = 5400;

export const isMark = <P extends Timed>(item: P | Mark): item is Mark => "type" in item;

export class Waiting<P extends Timed> {
    #items: (P | Mark)[] = [];
    #solving = false;

    get length() {
        return this.#items.length;
    }

    next(): P | Mark | undefined {
        return this.#items.shift();
    }

    mark(mark: Mark) {
        this.#solving = mark.type === "start";
        if (mark.type === "cancel") this.#items = [];
        if (mark.type === "start") {
            const over = this.#items.findLastIndex((item) => isMark(item) && item.type === "stop");
            if (over >= 0) this.#items.splice(0, over + 1, { type: "cancel" });
        }
        this.#items.push(mark);
    }

    picture(picture: P) {
        if (this.#items.length >= MOST) return;
        this.#items.push(picture);
        if (this.#solving) return;
        const from = this.#items.findLastIndex((item) => isMark(item)) + 1;
        if (this.#items.length - from > MOST_AT_REST) this.#items.splice(from + TAIL, 1);
    }
}
