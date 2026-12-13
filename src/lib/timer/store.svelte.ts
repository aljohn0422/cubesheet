import { DEFAULT_PREFS, type PrefStorage, type Prefs, type RecentWindow, type Theme } from "./prefs";
import { MemoryRepository, type Changes, type TimerRepository } from "./repository";
import {
    deleteRecord,
    editSolve,
    MAX_TIME_MS,
    newSession,
    newSolve,
    renameSession,
    restoreRecord,
    type Session,
    type Solve,
    type SolveEdit,
} from "./schema";
import { sessionStats, type SessionStats } from "./stats";

export const DEFAULT_SESSION_NAME = "練習";

const byCreated = (a: { createdAt: number; id: string }, b: { createdAt: number; id: string }) =>
    a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export class TimerStore {
    sessions = $state.raw<Session[]>([]);
    solves = $state.raw<Solve[]>([]);
    prefs = $state<Prefs>({ ...DEFAULT_PREFS });
    loaded = $state(false);
    rejected = $state(0);
    saveFailed = $state(false);

    get liveSessions(): Session[] {
        return this.memo("live", [this.sessions], () => this.sessions.filter((s) => s.deletedAt === null).toSorted(byCreated));
    }

    get current(): Session | undefined {
        const live = this.liveSessions;
        return live.find((s) => s.id === this.prefs.sessionId) ?? live[0];
    }

    get currentSolves(): Solve[] {
        const id = this.current?.id;
        return this.memo("solves", [this.solves, id], () =>
            this.solves.filter((s) => s.deletedAt === null && s.sessionId === id).toSorted(byCreated),
        );
    }

    get last(): Solve | undefined {
        return this.currentSolves.at(-1);
    }

    get stats(): SessionStats {
        const solves = this.currentSolves;
        return this.memo("stats", [solves], () => sessionStats(solves));
    }

    private cache = new Map<string, { keys: unknown[]; value: unknown }>();

    private memo<T>(name: string, keys: unknown[], compute: () => T): T {
        const hit = this.cache.get(name);
        if (hit && hit.keys.length === keys.length && hit.keys.every((k, i) => k === keys[i])) return hit.value as T;
        const value = compute();
        this.cache.set(name, { keys, value });
        return value;
    }

    constructor(
        private repo: TimerRepository,
        private prefStorage: PrefStorage,
        private now: () => number = Date.now,
    ) {}

    async load() {
        this.prefs = this.prefStorage.read();
        const snapshot = await this.repo.load();
        this.sessions = snapshot.sessions;
        this.solves = snapshot.solves;
        this.rejected = snapshot.rejected;
        if (this.liveSessions.length === 0) this.createSession(DEFAULT_SESSION_NAME);
        else if (this.current && this.current.id !== this.prefs.sessionId) this.setPrefs({ sessionId: this.current.id });
        this.loaded = true;
    }

    private pendingSessions = new Map<string, Session>();
    private pendingSolves = new Map<string, Solve>();

    get unsaved(): number {
        return this.pendingSessions.size + this.pendingSolves.size;
    }

    private persist(changes: Changes) {
        for (const s of changes.sessions ?? []) this.pendingSessions.set(s.id, s);
        for (const s of changes.solves ?? []) this.pendingSolves.set(s.id, s);
        const batch = { sessions: [...this.pendingSessions.values()], solves: [...this.pendingSolves.values()] };
        this.repo.save(batch).then(
            () => {
                for (const s of batch.sessions) if (this.pendingSessions.get(s.id) === s) this.pendingSessions.delete(s.id);
                for (const s of batch.solves) if (this.pendingSolves.get(s.id) === s) this.pendingSolves.delete(s.id);
                if (this.unsaved === 0) this.saveFailed = false;
            },
            () => (this.saveFailed = true),
        );
    }

    private apply(changes: Changes) {
        const replace = <T extends { id: string }>(list: T[], changed: T[] = []) => {
            const ids = new Set(changed.map((r) => r.id));
            return ids.size ? [...list.filter((r) => !ids.has(r.id)), ...changed] : list;
        };
        this.sessions = replace(this.sessions, changes.sessions);
        this.solves = replace(this.solves, changes.solves);
        this.persist(changes);
    }

    setPrefs(patch: Partial<Prefs>) {
        this.prefs = { ...this.prefs, ...patch };
        this.prefStorage.write($state.snapshot(this.prefs));
    }

    setWindow(window: RecentWindow) {
        this.setPrefs({ window });
    }

    setTheme(theme: Theme) {
        this.setPrefs({ theme });
    }

    addSolve(scramble: string, timeMs: number): Solve {
        const session = this.current;
        if (!session) throw new Error("no session");
        const tooLong = timeMs > MAX_TIME_MS;
        const made = newSolve(
            { sessionId: session.id, event: session.event, scramble, timeMs: tooLong ? MAX_TIME_MS : timeMs },
            this.now(),
        );
        const solve: Solve = tooLong ? { ...made, penalty: "DNF" } : made;
        this.apply({ solves: [solve] });
        return solve;
    }

    private solve(id: string) {
        const solve = this.solves.find((s) => s.id === id && s.deletedAt === null);
        if (!solve) throw new Error(`no solve ${id}`);
        return solve;
    }

    editSolve(id: string, edit: SolveEdit) {
        this.apply({ solves: [editSolve(this.solve(id), edit, this.now())] });
    }

    togglePenalty(id: string, penalty: "+2" | "DNF") {
        const solve = this.solve(id);
        this.editSolve(id, { penalty: solve.penalty === penalty ? "OK" : penalty });
    }

    toggleFavorite(id: string) {
        this.editSolve(id, { favorite: !this.solve(id).favorite });
    }

    deleteSolve(id: string) {
        this.apply({ solves: [deleteRecord(this.solve(id), this.now())] });
    }

    restoreSolve(id: string) {
        const solve = this.solves.find((s) => s.id === id && s.deletedAt !== null);
        if (!solve || !this.liveSessions.some((s) => s.id === solve.sessionId)) return;
        this.apply({ solves: [restoreRecord(solve, this.now())] });
    }

    selectSession(id: string) {
        if (this.liveSessions.some((s) => s.id === id)) this.setPrefs({ sessionId: id });
    }

    createSession(name: string): Session {
        const session = newSession(name, "333", this.now());
        this.apply({ sessions: [session] });
        this.setPrefs({ sessionId: session.id });
        return session;
    }

    renameSession(id: string, name: string) {
        const session = this.liveSessions.find((s) => s.id === id);
        if (session) this.apply({ sessions: [renameSession(session, name, this.now())] });
    }

    deleteSession(id: string) {
        const session = this.liveSessions.find((s) => s.id === id);
        if (!session) return;
        const now = this.now();
        const solves = this.solves.filter((s) => s.sessionId === id && s.deletedAt === null).map((s) => deleteRecord(s, now));
        this.apply({ sessions: [deleteRecord(session, now)], solves });
        if (this.liveSessions.length === 0) this.createSession(DEFAULT_SESSION_NAME);
        else if (this.prefs.sessionId === id) this.setPrefs({ sessionId: this.liveSessions[0].id });
    }
}

export async function openTimerStore(
    makeRepo: () => TimerRepository,
    prefs: PrefStorage,
    now: () => number = Date.now,
): Promise<{ store: TimerStore; persistent: boolean }> {
    try {
        const store = new TimerStore(makeRepo(), prefs, now);
        await store.load();
        return { store, persistent: true };
    } catch {
        const store = new TimerStore(new MemoryRepository(), prefs, now);
        await store.load();
        return { store, persistent: false };
    }
}
