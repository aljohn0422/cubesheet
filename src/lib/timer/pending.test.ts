import { describe, expect, it } from "vitest";
import { pendingScramble } from "./pending";

describe("pendingScramble", () => {
    it("keeps a scramble until it is cleared", () => {
        const values = new Map<string, string>();
        const storage = {
            getItem: (k: string) => values.get(k) ?? null,
            setItem: (k: string, v: string) => void values.set(k, v),
            removeItem: (k: string) => void values.delete(k),
        } as unknown as Storage;
        const pending = pendingScramble(() => storage);
        expect(pending.read()).toBeNull();
        pending.write("R U R'");
        expect(pendingScramble(() => storage).read()).toBe("R U R'");
        pending.write(null);
        expect(pending.read()).toBeNull();
    });

    it("does without a storage that is blocked", () => {
        const pending = pendingScramble(() => {
            throw new Error("blocked");
        });
        expect(() => pending.write("R")).not.toThrow();
        expect(pending.read()).toBeNull();
    });
});
