import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, parsePrefs, storagePrefs } from "./prefs";

describe("prefs", () => {
    it("reads what it wrote", () => {
        const data = new Map<string, string>();
        const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) } as unknown as Storage;
        const prefs = storagePrefs(() => storage);
        const saved = { sessionId: "a", theme: "dark", swipes: { up: "none", down: "+2", left: "DNF", right: "delete" }, inspection: true, hideTime: true, font: "martian", scrambleSize: 130, timeSize: 80 } as const;
        prefs.write(saved);
        expect(prefs.read()).toEqual(saved);
    });

    it("falls back to defaults on junk", () => {
        expect(parsePrefs("{")).toEqual(DEFAULT_PREFS);
        expect(parsePrefs("null")).toEqual(DEFAULT_PREFS);
        expect(parsePrefs('{"sessionId":3,"theme":"sepia","inspection":"yes","hideTime":1,"font":"comic","scrambleSize":"130","timeSize":300}')).toEqual(DEFAULT_PREFS);
        expect(parsePrefs('{"window":"none","theme":"dark"}')).toEqual({ ...DEFAULT_PREFS, theme: "dark" });
    });

    it("keeps the swipes it knows and defaults the rest", () => {
        const { swipes } = parsePrefs('{"swipes":{"up":"DNF","down":"explode","left":4}}');
        expect(swipes).toEqual({ ...DEFAULT_PREFS.swipes, up: "DNF" });
        expect(parsePrefs('{"swipes":"left"}')).toEqual(DEFAULT_PREFS);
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
