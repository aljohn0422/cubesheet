import { describe, expect, it } from "vitest";
import { memoryPrefs } from "./prefs";
import { MemoryRepository } from "./repository";
import { isDated, newSession, newSolve, parseSession, parseSolve } from "./schema";
import { DEFAULT_SESSION_NAME, TimerStore } from "./store.svelte";
import { backupName, backupText, readTransfer, TransferError } from "./transfer";

async function fresh(start = 1000) {
    let t = start;
    const store = new TimerStore(new MemoryRepository(), memoryPrefs(), () => (t += 10));
    await store.load();
    return store;
}

const problem = (text: string) => {
    try {
        readTransfer(text);
    } catch (e) {
        return e instanceof TransferError ? e.problem : e;
    }
};

const DATE = 1700000000;
const csTimer = (sessions: object, sessionData: object = {}) =>
    JSON.stringify({ ...sessions, properties: { sessionData: JSON.stringify(sessionData) } });

describe("backup", () => {
    it("brings every session back on an empty device, without an empty spare session", async () => {
        const store = await fresh();
        const a = store.addSolve("R U", 10000);
        store.togglePenalty(a.id, "+2");
        store.toggleFavorite(a.id);
        store.createSession("單手");
        store.addSolve("F", 20000);
        const gone = store.addSolve("L", 30000);
        store.deleteSolve(gone.id);

        const other = await fresh(500000);
        const incoming = readTransfer(backupText(store.sessions, store.solves));
        expect(await other.importRecords(incoming)).toMatchObject({ added: 2, known: 0 });
        expect(other.liveSessions.map((s) => s.name)).toEqual([DEFAULT_SESSION_NAME, "單手"]);
        expect(other.current?.name).toBe("單手");
        expect(other.solves.find((s) => s.id === a.id)).toMatchObject({ penalty: "+2", favorite: true, timeMs: 10000 });
        expect(await other.importRecords(incoming)).toMatchObject({ added: 0, known: 2 });
    });

    it("keeps newer edits here and brings deleted solves back", async () => {
        const store = await fresh();
        const edited = store.addSolve("R", 10000);
        const deleted = store.addSolve("U", 11000);
        const incoming = readTransfer(backupText(store.sessions, store.solves));
        store.togglePenalty(edited.id, "DNF");
        store.deleteSolve(deleted.id);
        const version = store.solves.find((s) => s.id === deleted.id)!.updatedAt;
        expect(await store.importRecords(incoming)).toMatchObject({ added: 1, known: 1 });
        expect(store.currentSolves.map((s) => s.penalty)).toEqual(["DNF", "OK"]);
        expect(store.solves.find((s) => s.id === deleted.id)!.updatedAt).toBeGreaterThan(version);
    });

    it("brings a deleted session back with its solves", async () => {
        const store = await fresh();
        store.addSolve("R", 10000);
        const text = backupText(store.sessions, store.solves);
        store.deleteSession(store.current!.id);
        expect((await store.importRecords(readTransfer(text))).added).toBe(1);
        expect(store.currentSolves).toHaveLength(1);
        expect(store.liveSessions).toHaveLength(1);
    });

    it("keeps a session that already has solves on screen", async () => {
        const store = await fresh();
        store.addSolve("R", 10000);
        const here = store.current!.id;
        const other = await fresh(90000);
        other.addSolve("U", 9000);
        await store.importRecords(readTransfer(backupText(other.sessions, other.solves)));
        expect(store.current!.id).toBe(here);
        expect(store.liveSessions).toHaveLength(2);
    });

    it("has everything stored before it reports, and says how far it is", async () => {
        const session = newSession("練習", "333", 1000);
        const made = Array.from({ length: 2500 }, (_, i) => newSolve({ sessionId: session.id, event: "333", scramble: "R", timeMs: 10000 + i }, 2000 + i));
        const repo = new MemoryRepository();
        const store = new TimerStore(repo, memoryPrefs());
        await store.load();
        const steps: number[] = [];
        await store.importRecords(readTransfer(backupText([session], made)), (saved) => steps.push(saved));
        expect(steps).toEqual([0, 1000, 2000]);
        expect(repo.solves.size).toBe(2500);
        expect(store.unsaved).toBe(0);
    });

    it("keeps an edit made while the import is being stored", async () => {
        const repo = new MemoryRepository();
        let t = 1000;
        const store = new TimerStore(repo, memoryPrefs(), () => (t += 10));
        await store.load();
        const solve = store.addSolve("R", 10000);
        const file = JSON.parse(backupText(store.sessions, store.solves));
        file.solves[0] = { ...file.solves[0], favorite: true, updatedAt: solve.updatedAt + 1 };
        await store.importRecords(readTransfer(JSON.stringify(file)), () => store.togglePenalty(solve.id, "DNF"));
        await Promise.resolve();
        expect(store.currentSolves[0].penalty).toBe("DNF");
        expect(repo.solves.get(solve.id)).toMatchObject({ penalty: "DNF" });
    });

    it("shows nothing new when storage refuses", async () => {
        const other = await fresh();
        other.addSolve("R", 10000);
        const repo = new MemoryRepository();
        const store = new TimerStore(repo, memoryPrefs());
        await store.load();
        repo.save = async () => {
            throw new Error("full");
        };
        await expect(store.importRecords(readTransfer(backupText(other.sessions, other.solves)))).rejects.toThrow("full");
        expect(store.liveCount).toBe(0);
    });

    it("counts broken records and names bad files", async () => {
        const store = await fresh();
        store.addSolve("R", 10000);
        const file = JSON.parse(backupText(store.sessions, store.solves));
        file.solves.push({ ...file.solves[0], id: "x", timeMs: -1 }, { ...file.solves[0], id: "y", sessionId: "nowhere" });
        expect(readTransfer(JSON.stringify(file))).toMatchObject({ broken: 2, otherEvents: 0 });
        expect(problem("hello")).toBe("unreadable");
        expect(problem("[]")).toBe("unreadable");
        expect(problem("{}")).toBe("unreadable");
        expect(problem(JSON.stringify({ ...file, format: 2 }))).toBe("newer");
        expect(problem(csTimer({ session1: [] }))).toBe("empty");
    });

    it("names the file by the local date", () => {
        expect(backupName(new Date(2026, 0, 5).getTime())).toBe("cubesheet-timer-2026-01-05.json");
    });
});

describe("csTimer file", () => {
    const text = csTimer(
        {
            session1: [
                [[0, 12345], "R U R'", "", DATE],
                [[2000, 13000], "F2", "note", DATE + 30],
                [[-1, 14000, 5000], "L", "", DATE + 60],
                [[0, 0], "L", "", DATE + 90],
            ],
            session2: [[[0, 25000], "U", "", DATE + 5]],
            session3: [[[0, 3000], "R U", "", DATE]],
            session5: [[[0, 90000], "R++ D--", "", DATE]],
            session4: [],
        },
        { 1: { name: 1, opt: {} }, 2: { name: "OH", opt: { scrType: "333oh" } }, 3: { name: "PLL", opt: { scrType: "pll" } }, 5: { name: "mega", opt: { scrType: "mgmp" } } },
    );

    it("reads times, penalties, scrambles and dates", () => {
        const incoming = readTransfer(text);
        expect(incoming).toMatchObject({ otherEvents: 1, broken: 1 });
        expect(incoming.sessions.map((s) => s.name)).toEqual(["csTimer 1", "OH", "mega"]);
        expect(incoming.sessions.map((s) => s.event)).toEqual(["333", "333oh", "minx"]);
        expect(incoming.solves.map((s) => s.event)).toEqual(["333", "333", "333", "333oh", "minx"]);
        expect(incoming.solves.slice(0, 3)).toMatchObject([
            { timeMs: 12345, penalty: "OK", scramble: "R U R'", createdAt: DATE * 1000 },
            { timeMs: 13000, penalty: "+2" },
            { timeMs: 14000, penalty: "DNF" },
        ]);
        for (const s of incoming.sessions) expect(parseSession(s)).toEqual(s);
        for (const s of incoming.solves) expect(parseSolve(s)).toEqual(s);
    });

    it("adds only what is new when the same file comes again", async () => {
        const store = await fresh();
        expect((await store.importRecords(readTransfer(text))).added).toBe(5);
        expect(await store.importRecords(readTransfer(text))).toMatchObject({ added: 0, known: 5 });
        const longer = JSON.parse(text);
        longer.session1.push([[0, 11000], "B", "", DATE + 120]);
        expect((await store.importRecords(readTransfer(JSON.stringify(longer)))).added).toBe(1);
    });

    it("gives solves the event their session already has here", async () => {
        const store = await fresh();
        const earlier = readTransfer(text);
        await store.importRecords({ sessions: earlier.sessions.map((s) => ({ ...s, event: "333" as const })), solves: [] });
        await store.importRecords(readTransfer(text));
        expect(new Set(store.solves.map((s) => s.event))).toEqual(new Set(["333"]));
    });

    it("keeps the order of solves without a date, and of twins", () => {
        const { solves } = readTransfer(
            csTimer({ session1: [[[0, 5000], "A"], [[0, 6000], "B"], [[0, 7000], "C", "", DATE], [[0, 7000], "C", "", DATE]] }),
        );
        expect(solves.map((s) => s.timeMs)).toEqual([5000, 6000, 7000, 7000]);
        expect(solves.every((s, i) => i === 0 || s.createdAt > solves[i - 1].createdAt)).toBe(true);
        expect(new Set(solves.map((s) => s.id)).size).toBe(4);
    });

    it("leaves a session without any dates undated", () => {
        const { sessions, solves } = readTransfer(csTimer({ session1: [[[0, 5000], "A"], [[0, 6000], "B"]] }), DATE * 1000);
        expect(solves.map((s) => isDated(s.createdAt))).toEqual([false, false]);
        expect(solves[1].createdAt).toBeGreaterThan(solves[0].createdAt);
        expect(sessions[0].createdAt).toBe(DATE * 1000);
        for (const s of solves) expect(parseSolve(s)).toEqual(s);
    });

    it("gives 60,000 solves their own ids", () => {
        const list = Array.from({ length: 60000 }, (_, i) => [[0, 9000 + (i % 700)], "R U F", "", DATE + i * 20]);
        const { solves } = readTransfer(csTimer({ session1: list }));
        expect(new Set(solves.map((s) => s.id.slice(0, 18))).size).toBeGreaterThan(59998);
        expect(new Set(solves.map((s) => s.id)).size).toBe(60000);
    });
});
