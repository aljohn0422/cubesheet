import { describe, expect, it } from "vitest";
import {
    deleteRecord,
    editSolve,
    newerOf,
    newSession,
    newSolve,
    parseSession,
    parseSolve,
    editSession,
    MAX_TIME_MS,
    SchemaError,
    SCHEMA_VERSION,
    uuidFromBytes,
} from "./schema";

const solve = () => newSolve({ sessionId: "s1", event: "333", scramble: "R U R' U'", timeMs: 12345.6 }, 1000);

describe("records", () => {
    it("creates a solve with whole milliseconds, no penalty and sync fields", () => {
        const s = solve();
        expect(s).toMatchObject({
            schemaVersion: SCHEMA_VERSION,
            timeMs: 12346,
            penalty: "OK",
            favorite: false,
            createdAt: 1000,
            updatedAt: 1000,
            deletedAt: null,
        });
        expect(s.id).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("moves updatedAt forward on every change, even when the clock does not", () => {
        const s = solve();
        const edited = editSolve(s, { penalty: "+2" }, 500);
        expect(edited.updatedAt).toBe(1001);
        const deleted = deleteRecord(edited, 900);
        expect(deleted.deletedAt).toBe(1002);
        expect(deleted.updatedAt).toBe(1002);
        expect(editSession(newSession("a", "333", 50), { name: "b", event: "333" }, 10).updatedAt).toBe(51);
    });

    it("refuses to make a solve it could not read back", () => {
        const make = (timeMs: number) => newSolve({ sessionId: "s1", event: "333", scramble: "R", timeMs });
        expect(() => make(MAX_TIME_MS + 1)).toThrow(SchemaError);
        expect(() => make(0)).toThrow(SchemaError);
        expect(make(MAX_TIME_MS).timeMs).toBe(MAX_TIME_MS);
    });

    it("reads solves with and without stages", () => {
        const { stages: _, ...old } = solve();
        expect(parseSolve(old).stages).toBeNull();
        const ends = [1000, 2000, 2000, 5000];
        expect(parseSolve({ ...solve(), stages: ends }).stages).toEqual(ends);
        for (const stages of [[], [2000, 1000], [1.5], [-1], [99999], [1, 2, 3, 4, 5, 6, 7, 8], "1"]) {
            expect(() => parseSolve({ ...solve(), stages })).toThrow(SchemaError);
        }
    });

    it("makes version 4 UUIDs from random bytes where randomUUID is missing", () => {
        expect(uuidFromBytes(new Uint8Array(16))).toBe("00000000-0000-4000-8000-000000000000");
        expect(uuidFromBytes(new Uint8Array(16).fill(255))).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff");
        expect(uuidFromBytes(crypto.getRandomValues(new Uint8Array(16)))).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    });

    it("cleans session names", () => {
        expect(newSession("  週末   練習 ").name).toBe("週末 練習");
        expect(() => newSession("   ")).toThrow(SchemaError);
        expect(newSession("x".repeat(100)).name).toHaveLength(40);
    });
});

describe("parse", () => {
    it("round-trips through JSON", () => {
        const s = solve();
        expect(parseSolve(JSON.parse(JSON.stringify(s)))).toEqual(s);
        const session = newSession("練習");
        expect(parseSession(JSON.parse(JSON.stringify(session)))).toEqual(session);
    });

    it("drops unknown fields", () => {
        expect(parseSolve({ ...solve(), extra: 1 })).not.toHaveProperty("extra");
    });

    it.each([
        ["schemaVersion", 2],
        ["id", ""],
        ["timeMs", 0],
        ["timeMs", 12.5],
        ["timeMs", "12"],
        ["penalty", "+4"],
        ["favorite", "yes"],
        ["event", "magic"],
        ["sessionId", ""],
        ["createdAt", -1],
        ["updatedAt", 999],
        ["deletedAt", undefined],
    ])("rejects a solve with %s = %j", (field, value) => {
        const err = (() => {
            try {
                parseSolve({ ...solve(), [field]: value });
            } catch (e) {
                return e;
            }
        })();
        expect(err).toBeInstanceOf(SchemaError);
        expect((err as SchemaError).field).toBe(field);
    });

    it("rejects things that are not records", () => {
        expect(() => parseSolve(null)).toThrow(SchemaError);
        expect(() => parseSession([])).toThrow(SchemaError);
    });
});

describe("newerOf", () => {
    it("keeps the later update, and a delete on a tie", () => {
        const a = solve();
        const b = editSolve(a, { favorite: true }, 2000);
        expect(newerOf(a, b)).toBe(b);
        expect(newerOf(b, a)).toBe(b);
        const fav = editSolve(a, { favorite: true }, 3000);
        const gone = deleteRecord(a, 3000);
        expect(newerOf(fav, gone)).toBe(gone);
        expect(newerOf(gone, fav)).toBe(gone);
    });

    it("picks the same copy whichever side runs it, even on a tie", () => {
        const a = solve();
        const plus2 = editSolve(a, { penalty: "+2" }, 5000);
        const dnf = { ...editSolve(a, { penalty: "DNF" }, 5000) };
        const reordered = Object.fromEntries(Object.entries(dnf).reverse()) as typeof dnf;
        expect(plus2.updatedAt).toBe(dnf.updatedAt);
        expect(newerOf(plus2, dnf)).toEqual(newerOf(dnf, plus2));
        expect(newerOf(plus2, reordered)).toEqual(newerOf(reordered, plus2));
        expect(newerOf(plus2, reordered)).toEqual(newerOf(plus2, dnf));
        const both = deleteRecord(a, 7000);
        const bothFav = { ...deleteRecord(editSolve(a, { favorite: true }, 1), 7000) };
        expect(newerOf(both, bothFav)).toEqual(newerOf(bothFav, both));
    });

    it("refuses to merge different records", () => {
        expect(() => newerOf(solve(), solve())).toThrow(SchemaError);
    });
});
