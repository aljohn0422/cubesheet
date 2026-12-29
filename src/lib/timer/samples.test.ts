import { describe, expect, it } from "vitest";
import { memoryPrefs } from "./prefs";
import { MemoryRepository, snapshotOf } from "./repository";
import { addSamples, sampleRecords } from "./samples";
import { TimerStore } from "./store.svelte";

const NOW = Date.UTC(2026, 11, 29, 12);

async function fresh() {
    const store = new TimerStore(new MemoryRepository(), memoryPrefs(), () => NOW);
    await store.load();
    return store;
}

describe("sample solves", () => {
    it("are valid records from the past", () => {
        const records = sampleRecords(NOW);
        expect(snapshotOf(records).rejected).toBe(0);
        expect(records.solves.every((s) => s.createdAt < NOW)).toBe(true);
    });

    it("fill an empty store and open the main session", async () => {
        const store = await fresh();
        await addSamples(store, NOW);
        expect(store.liveSessions.map((s) => s.name)).toEqual(["示範 雙手", "示範 單手"]);
        expect(store.current?.name).toBe("示範 雙手");
        expect(store.currentSolves).toHaveLength(504);
    });

    it("go beside solves that are already there", async () => {
        const store = await fresh();
        const own = store.addSolve("R U", 9000);
        await addSamples(store, NOW);
        expect(store.current?.name).toBe("示範 雙手");
        store.selectSession(own.sessionId);
        expect(store.currentSolves).toEqual([own]);
    });

    it("come only once, also after they are deleted", async () => {
        const store = await fresh();
        await addSamples(store, NOW);
        const { length } = store.solves;
        for (const { id } of store.liveSessions) store.deleteSession(id);
        await addSamples(store, NOW);
        expect(store.solves).toHaveLength(length);
        expect(store.liveCount).toBe(0);
    });
});
