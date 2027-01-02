import { describe, expect, it } from "vitest";
import { isMark, Waiting } from "./waiting";

const fill = (waiting: Waiting<{ at: number }>, from: number, count: number) => {
    for (let n = 0; n < count; n++) waiting.picture({ at: from + n });
};
const rest = (waiting: Waiting<{ at: number }>) => {
    const all: (string | number)[] = [];
    for (let item = waiting.next(); item; item = waiting.next()) all.push(isMark(item) ? item.type : item.at);
    return all;
};

describe("pictures that wait", () => {
    it("keeps every picture of a solve, however slow the reading", () => {
        const waiting = new Waiting<{ at: number }>();
        waiting.mark({ type: "start", at: 0 });
        fill(waiting, 0, 900);
        waiting.mark({ type: "stop", at: 900, scramble: "", solve: 1 });
        expect(waiting.length).toBe(902);
    });

    it("leaves out old pictures at rest, but not the newest nor those just after a stop", () => {
        const waiting = new Waiting<{ at: number }>();
        waiting.mark({ type: "start", at: 0 });
        waiting.mark({ type: "stop", at: 0, scramble: "", solve: 1 });
        fill(waiting, 0, 200);
        const left = rest(waiting).slice(2);
        expect(left).toHaveLength(50);
        expect(left.slice(0, 25)).toEqual(Array.from({ length: 25 }, (_, n) => n));
        expect(left.slice(25)).toEqual(Array.from({ length: 25 }, (_, n) => 175 + n));
    });

    it("gives up a solve that still waits when the next one starts", () => {
        const waiting = new Waiting<{ at: number }>();
        waiting.mark({ type: "start", at: 0 });
        fill(waiting, 0, 10);
        waiting.mark({ type: "stop", at: 10, scramble: "", solve: 1 });
        fill(waiting, 10, 2);
        waiting.mark({ type: "start", at: 12 });
        expect(rest(waiting)).toEqual(["cancel", 10, 11, "start"]);
    });

    it("forgets everything on a cancel", () => {
        const waiting = new Waiting<{ at: number }>();
        fill(waiting, 0, 3);
        waiting.mark({ type: "cancel" });
        expect(rest(waiting)).toEqual(["cancel"]);
    });
});
