import { describe, expect, it } from "vitest";
import { tabText } from "./pending";

describe("tabText", () => {
    it("keeps a scramble until it is cleared", () => {
        const values = new Map<string, string>();
        const storage = {
            getItem: (k: string) => values.get(k) ?? null,
            setItem: (k: string, v: string) => void values.set(k, v),
            removeItem: (k: string) => void values.delete(k),
        } as unknown as Storage;
        const pending = tabText("scramble", () => storage);
        expect(pending.read()).toBeNull();
        pending.write("R U R'");
        expect(tabText("scramble", () => storage).read()).toBe("R U R'");
        pending.write(null);
        expect(pending.read()).toBeNull();
    });

    it("does without a storage that is blocked", () => {
        const pending = tabText("scramble", () => {
            throw new Error("blocked");
        });
        expect(() => pending.write("R")).not.toThrow();
        expect(pending.read()).toBeNull();
    });
});
