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
        expect(store.liveSessions.map((s) => s.name).sort()).toEqual(["主力", "單手"].sort());
        expect(store.current?.name).toBe("主力");
        expect(store.currentSolves).toHaveLength(504);
    });

    it("stay out once there is any solve, even a deleted one", async () => {
        const store = await fresh();
        store.deleteSolve(store.addSolve("R U", 9000).id);
        await addSamples(store, NOW);
        expect(store.solves).toHaveLength(1);
    });
});
