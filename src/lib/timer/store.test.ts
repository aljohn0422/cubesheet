import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, memoryPrefs } from "./prefs";
import { MemoryRepository } from "./repository";
import { MAX_TIME_MS, newSession, newSolve } from "./schema";
import { DEFAULT_SESSION_NAME, openTimerStore, TimerStore } from "./store.svelte";

function clock(start = 1000) {
    let t = start;
    return () => (t += 10);
}

async function fresh() {
    const repo = new MemoryRepository();
    const prefs = memoryPrefs();
    const store = new TimerStore(repo, prefs, clock());
    await store.load();
    return { repo, prefs, store };
}

const settle = () => new Promise((r) => setTimeout(r));

describe("TimerStore", () => {
    it("creates a default session on first load and remembers it", async () => {
        const { store, prefs, repo } = await fresh();
        await settle();
        expect(store.liveSessions.map((s) => s.name)).toEqual([DEFAULT_SESSION_NAME]);
        expect(prefs.value.sessionId).toBe(store.current?.id);
        expect(repo.sessions.size).toBe(1);
    });

    it("records solves and keeps stats for the current session", async () => {
        const { store, repo } = await fresh();
        for (const t of [10000, 11000, 12000, 13000, 30000]) store.addSolve("R U", t);
        expect(store.stats).toMatchObject({ count: 5, best: 10000, ao5: 12000, ao12: null });
        const last = store.last!;
        store.togglePenalty(last.id, "DNF");
        expect(store.stats.ao5).toBe(12000);
        store.togglePenalty(store.currentSolves[0].id, "DNF");
        expect(store.stats.ao5).toBe("DNF");
        store.togglePenalty(store.currentSolves[0].id, "DNF");
        expect(store.currentSolves[0].penalty).toBe("OK");
        await settle();
        expect(repo.solves.size).toBe(5);
    });

    it("keeps a solve longer than a day as a DNF that survives a reload", async () => {
        const { store, repo } = await fresh();
        const s = store.addSolve("R", MAX_TIME_MS + 5000);
        expect(s).toMatchObject({ timeMs: MAX_TIME_MS, penalty: "DNF" });
        await settle();
        const reloaded = new TimerStore(repo, memoryPrefs({ ...DEFAULT_PREFS, sessionId: store.current!.id }), clock());
        await reloaded.load();
        expect(reloaded.rejected).toBe(0);
        expect(reloaded.currentSolves.map((x) => x.id)).toEqual([s.id]);
    });

    it("deletes by tombstone so a later sync can see the delete", async () => {
        const { store, repo } = await fresh();
        const a = store.addSolve("R", 9000);
        store.addSolve("U", 9500);
        store.deleteSolve(a.id);
        expect(store.currentSolves.map((s) => s.timeMs)).toEqual([9500]);
        await settle();
        expect(repo.solves.get(a.id)).toMatchObject({ id: a.id, deletedAt: expect.any(Number) });
    });

    it("restores a deleted solve as a newer version, so a sync keeps the restore", async () => {
        const { store, repo } = await fresh();
        const a = store.addSolve("R", 9000);
        store.deleteSolve(a.id);
        await settle();
        const deleted = repo.solves.get(a.id) as { updatedAt: number };
        store.restoreSolve(a.id);
        expect(store.currentSolves.map((s) => s.id)).toEqual([a.id]);
        await settle();
        expect(repo.solves.get(a.id)).toMatchObject({ deletedAt: null, updatedAt: expect.any(Number) });
        expect((repo.solves.get(a.id) as { updatedAt: number }).updatedAt).toBeGreaterThan(deleted.updatedAt);
    });

    it("does not restore a solve whose session is gone", async () => {
        const { store } = await fresh();
        const first = store.current!.id;
        const a = store.addSolve("R", 9000);
        store.createSession("單手");
        store.deleteSession(first);
        store.restoreSolve(a.id);
        expect(store.solves.find((s) => s.id === a.id)?.deletedAt).not.toBeNull();
    });

    it("keeps each session's solves apart", async () => {
        const { store } = await fresh();
        store.addSolve("R", 9000);
        const first = store.current!.id;
        const second = store.createSession("單手");
        expect(store.current?.id).toBe(second.id);
        expect(store.currentSolves).toEqual([]);
        store.addSolve("U", 20000);
        store.selectSession(first);
        expect(store.currentSolves.map((s) => s.timeMs)).toEqual([9000]);
    });

    it("records solves under the event of their session", async () => {
        const { store } = await fresh();
        expect(store.createSession("Megaminx", "minx").event).toBe("minx");
        expect(store.addSolve("R++", 90000).event).toBe("minx");
        expect(store.createSession("練習").event).toBe("333");
    });

    it("knows which session names are taken", async () => {
        const { store } = await fresh();
        const oh = store.createSession("Week OH");
        expect(store.nameTaken(" week  oh ")).toBe(true);
        expect(store.nameTaken("Week OH", oh.id)).toBe(false);
        expect(store.nameTaken("")).toBe(false);
        store.deleteSession(oh.id);
        expect(store.nameTaken("Week OH")).toBe(false);
    });

    it("deletes a session with its solves, and never leaves zero sessions", async () => {
        const { store, repo } = await fresh();
        const only = store.current!.id;
        const s = store.addSolve("R", 9000);
        store.deleteSession(only);
        expect(store.liveSessions).toHaveLength(1);
        expect(store.current?.id).not.toBe(only);
        await settle();
        expect(repo.solves.get(s.id)).toMatchObject({ deletedAt: expect.any(Number) });
        expect(repo.sessions.get(only)).toMatchObject({ deletedAt: expect.any(Number) });
    });

    it("loads stored records, skips broken ones and orders solves by time", async () => {
        const repo = new MemoryRepository();
        const session = newSession("練習", "333", 1);
        await repo.save({
            sessions: [session],
            solves: [
                newSolve({ sessionId: session.id, event: "333", scramble: "B", timeMs: 2000 }, 200),
                newSolve({ sessionId: session.id, event: "333", scramble: "A", timeMs: 1000 }, 100),
            ],
        });
        repo.solves.set("bad", { id: "bad", timeMs: -1 });
        const prefs = memoryPrefs({ ...DEFAULT_PREFS, sessionId: "gone", theme: "dark" });
        const store = new TimerStore(repo, prefs, clock());
        await store.load();
        expect(store.rejected).toBe(1);
        expect(store.current?.id).toBe(session.id);
        expect(prefs.value).toEqual({ ...DEFAULT_PREFS, sessionId: session.id, theme: "dark" });
        expect(store.currentSolves.map((s) => s.scramble)).toEqual(["A", "B"]);
    });

    it("flags a failed save", async () => {
        const repo = new MemoryRepository();
        const store = new TimerStore(repo, memoryPrefs(), clock());
        await store.load();
        repo.save = () => Promise.reject(new Error("quota"));
        store.addSolve("R", 9000);
        await settle();
        expect(store.saveFailed).toBe(true);
    });

    it("retries a failed save with the next one, and clears the warning only once it is stored", async () => {
        const repo = new MemoryRepository();
        const store = new TimerStore(repo, memoryPrefs(), clock());
        await store.load();
        await settle();
        const save = repo.save.bind(repo);
        repo.save = () => Promise.reject(new Error("quota"));
        const lost = store.addSolve("R", 9000);
        await settle();
        expect(store.saveFailed).toBe(true);
        expect(store.unsaved).toBe(1);
        repo.save = save;
        const next = store.addSolve("U", 9500);
        await settle();
        expect(store.saveFailed).toBe(false);
        expect(store.unsaved).toBe(0);
        expect(repo.solves.has(lost.id)).toBe(true);
        expect(repo.solves.has(next.id)).toBe(true);
    });

    it("keeps the newest version of a record that changed while its save was in flight", async () => {
        const repo = new MemoryRepository();
        const store = new TimerStore(repo, memoryPrefs(), clock());
        await store.load();
        await settle();
        const s = store.addSolve("R", 9000);
        store.togglePenalty(s.id, "+2");
        await settle();
        expect(store.unsaved).toBe(0);
        expect(repo.solves.get(s.id)).toMatchObject({ penalty: "+2" });
    });

    it("still opens a working store in memory when storage cannot load", async () => {
        const broken = new MemoryRepository();
        broken.load = () => Promise.reject(new Error("blocked"));
        const { store, persistent } = await openTimerStore(() => broken, memoryPrefs(), clock());
        expect(persistent).toBe(false);
        expect(store.current?.name).toBe(DEFAULT_SESSION_NAME);
        store.addSolve("R", 9000);
        expect(store.stats.count).toBe(1);
    });

    it("falls back the same way when the repository cannot even be created", async () => {
        const { persistent, store } = await openTimerStore(() => {
            throw new ReferenceError("indexedDB is not defined");
        }, memoryPrefs());
        expect(persistent).toBe(false);
        expect(store.liveSessions).toHaveLength(1);
    });
});
