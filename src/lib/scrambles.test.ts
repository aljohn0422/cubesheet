import { describe, expect, it } from "vitest";
import { compactSquare1, ScrambleQueue } from "./scrambles";

describe("compactSquare1", () => {
    it("writes the turns the way the WCA does", () => {
        expect(compactSquare1("(0, 5) / (-3, 0) / (-6, -2)")).toBe("(0,5)/ (-3,0)/ (-6,-2)");
        expect(compactSquare1("(1, 0) / (3, 3) /")).toBe("(1,0)/ (3,3)/");
    });
});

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

    function shelf(text: string | null = null) {
        return { read: () => text, write: (next: string | null) => void (text = next) };
    }

    const counted = (name: string) => {
        let n = 0;
        return async () => `${name}${++n}`;
    };

    const settled = () => new Promise((r) => setTimeout(r));

    it("saves the one ahead and starts the next visit with it", async () => {
        const spare = shelf();
        const first = new ScrambleQueue(counted("A"), spare);
        const shown = await first.take();
        await settled();
        const saved = spare.read();
        expect(saved).not.toBeNull();
        expect(saved).not.toBe(shown);

        const later = new ScrambleQueue(() => new Promise(() => {}), spare);
        expect(await later.take()).toBe(saved);
        expect(spare.read()).toBeNull();
    });

    it("does not make a scramble while a saved one waits", async () => {
        let n = 0;
        const queue = new ScrambleQueue(async () => `S${++n}`, shelf("kept"));
        queue.prepare();
        expect(n).toBe(0);
        expect(await queue.take()).toBe("kept");
        expect(n).toBe(1);
    });

    it("never gives two tabs the same scramble", async () => {
        const spare = shelf("kept");
        const a = new ScrambleQueue(counted("A"), spare);
        const b = new ScrambleQueue(counted("B"), spare);
        a.prepare();
        b.prepare();
        const seen: string[] = [];
        for (let i = 0; i < 5; i++) {
            seen.push(await a.take());
            if (i % 2) await settled();
            seen.push(await b.take());
            await settled();
        }
        expect(new Set(seen).size).toBe(seen.length);
    });

    it("works on when nothing can be saved", async () => {
        const queue = new ScrambleQueue(counted("S"), { read: () => null, write: () => {} });
        expect(await queue.take()).toBe("S1");
        await settled();
        expect(await queue.take()).toBe("S2");
    });
});
