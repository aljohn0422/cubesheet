import { describe, expect, it } from "vitest";
import { ScrambleQueue } from "./scrambles";

describe("ScrambleQueue", () => {
    it("hands out scrambles in order and keeps one ready ahead", async () => {
        let n = 0;
        const queue = new ScrambleQueue(async () => `S${++n}`);
        expect(await queue.take()).toBe("S1");
        expect(n).toBe(2);
        expect(await queue.take()).toBe("S2");
        expect(n).toBe(3);
    });

    it("can make the first one ready before it is asked for", async () => {
        let n = 0;
        const queue = new ScrambleQueue(async () => `S${++n}`);
        queue.prepare();
        queue.prepare();
        expect(n).toBe(1);
        expect(await queue.take()).toBe("S1");
    });

    it("retries after a failed scramble", async () => {
        let n = 0;
        const queue = new ScrambleQueue(async () => {
            n++;
            if (n === 2) throw new Error("worker");
            return `S${n}`;
        });
        expect(await queue.take()).toBe("S1");
        await new Promise((r) => setTimeout(r));
        expect(await queue.take()).toBe("S3");
    });
});
