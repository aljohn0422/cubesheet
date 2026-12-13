import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, parsePrefs, storagePrefs } from "./prefs";

describe("prefs", () => {
    it("reads what it wrote", () => {
        const data = new Map<string, string>();
        const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) } as unknown as Storage;
        const prefs = storagePrefs(() => storage);
        prefs.write({ sessionId: "a", window: "ao12", theme: "dark" });
        expect(prefs.read()).toEqual({ sessionId: "a", window: "ao12", theme: "dark" });
    });

    it("falls back to defaults on junk", () => {
        expect(parsePrefs("{")).toEqual(DEFAULT_PREFS);
        expect(parsePrefs("null")).toEqual(DEFAULT_PREFS);
        expect(parsePrefs('{"sessionId":3,"window":"ao100","theme":"sepia"}')).toEqual(DEFAULT_PREFS);
        expect(parsePrefs('{"window":"none"}')).toEqual({ ...DEFAULT_PREFS, window: "none" });
    });

    it("never throws when storage is blocked or full", () => {
        const blocked = storagePrefs(() => {
            throw new DOMException("denied", "SecurityError");
        });
        expect(blocked.read()).toEqual(DEFAULT_PREFS);
        expect(() => blocked.write(DEFAULT_PREFS)).not.toThrow();
        const full = storagePrefs(
            () =>
                ({
                    getItem: () => null,
                    setItem: () => {
                        throw new DOMException("full", "QuotaExceededError");
                    },
                }) as unknown as Storage,
        );
        expect(() => full.write(DEFAULT_PREFS)).not.toThrow();
    });
});
