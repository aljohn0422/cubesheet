import { DEFAULT_PREFS, type PrefStorage, type Prefs, type Theme } from "./prefs";
import type { Swipe, SwipeAction } from "./swipe";
import { MemoryRepository, type Changes, type TimerRepository } from "./repository";
import {
    deleteRecord,
    isDated,
    editSolve,
    MAX_TIME_MS,
    newSession,
    newSolve,
    editSession,
    restoreRecord,
    sameName,
    type EventId,
    type Session,
    type Solve,
    type SolveEdit,
    type SyncFields,
    type Penalty,
} from "./schema";
import { sessionStats, type SessionStats } from "./stats";
import { sameSolve, settleIncoming, takeIncoming, type Incoming } from "./transfer";

export const DEFAULT_SESSION_NAME = "練習";

const byCreated = (a: { createdAt: number; id: string }, b: { createdAt: number; id: string }) =>
    a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export interface ImportResult {
    added: number;
    known: number;
    replaced: number;
    homes: Session[];
}

const IMPORT_BATCH = 1000;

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
        this.show(changes);
        this.persist(changes);
    }

    private show(changes: Changes) {
        const replace = <T extends { id: string }>(list: T[], changed: T[] = []) => {
            const ids = new Set(changed.map((r) => r.id));
            return ids.size ? [...list.filter((r) => !ids.has(r.id)), ...changed] : list;
        };
        this.sessions = replace(this.sessions, changes.sessions);
        this.solves = replace(this.solves, changes.solves);
    }

    setPrefs(patch: Partial<Prefs>) {
        this.prefs = { ...this.prefs, ...patch };
        this.prefStorage.write($state.snapshot(this.prefs));
    }

    setTheme(theme: Theme) {
        this.setPrefs({ theme });
    }

    setSwipe(way: Swipe, action: SwipeAction) {
        this.setPrefs({ swipes: { ...this.prefs.swipes, [way]: action } });
    }

    addSolve(scramble: string, timeMs: number, penalty: Penalty = "OK", stages: number[] | null = null): Solve {
        const session = this.current;
        if (!session) throw new Error("no session");
        const tooLong = timeMs > MAX_TIME_MS;
        const made = newSolve(
            { sessionId: session.id, event: session.event, scramble, timeMs: tooLong ? MAX_TIME_MS : timeMs },
            this.now(),
        );
        const solve: Solve = { ...made, penalty: tooLong ? "DNF" : penalty, stages };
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

    get liveCount(): number {
        return this.memo("count", [this.solves], () => this.solves.reduce((n, s) => n + (s.deletedAt === null ? 1 : 0), 0));
    }

    async importRecords(incoming: Pick<Incoming, "sessions" | "solves">, onprogress: (saved: number, total: number) => void = () => {}): Promise<ImportResult> {
        const now = this.now();
        const before = { sessions: this.sessions, solves: this.solves, sessionId: this.current?.id };
        const sessions = takeIncoming(this.sessions, incoming.sessions, now);
        const events = new Map([...this.sessions, ...sessions.taken].map((s) => [s.id, s.event]));
        const matched = incoming.solves.map((s) => ({ ...s, event: events.get(s.sessionId) ?? s.event }));
        const solves = takeIncoming(this.solves, matched, now);
        const undated = new Map(this.solves.filter((s) => s.deletedAt === null && s.scramble && !isDated(s.createdAt)).map((s) => [sameSolve(s), s]));
        const replaced = new Set<string>();
        solves.taken = solves.taken.map((s) => {
            const old = isDated(s.createdAt) ? undated.get(sameSolve(s)) : undefined;
            if (!old || replaced.has(old.id)) return s;
            replaced.add(old.id);
            return { ...s, penalty: s.penalty === "OK" ? old.penalty : s.penalty, favorite: s.favorite || old.favorite };
        });
        const here = new Set(this.liveSessions.map((s) => s.id));
        const filled = new Set(solves.taken.map((s) => s.sessionId));
        const housed = new Set(incoming.solves.map((s) => s.sessionId));
        sessions.taken = sessions.taken.filter((s) => here.has(s.id) || filled.has(s.id) || !housed.has(s.id));
        await this.repo.save({ sessions: sessions.taken });
        for (let from = 0; from < solves.taken.length; from += IMPORT_BATCH) {
            onprogress(from, solves.taken.length);
            await this.repo.save({ solves: solves.taken.slice(from, from + IMPORT_BATCH) });
        }
        const settledSessions = settleIncoming(this.sessions, sessions.taken);
        const settledSolves = settleIncoming(this.solves, solves.taken);
        const spare = this.liveSessions.find((s) => s.name === DEFAULT_SESSION_NAME && s.id === this.current?.id && this.currentSolves.length === 0);
        this.show({ sessions: settledSessions.fresh, solves: settledSolves.fresh });
        if (settledSessions.edited.length + settledSolves.edited.length) this.persist({ sessions: settledSessions.edited, solves: settledSolves.edited });
        const old = this.solves.filter((s) => replaced.has(s.id) && s.deletedAt === null);
        if (old.length) {
            const emptied = this.current?.id === old[0].sessionId;
            this.apply({ solves: old.map((s) => deleteRecord(s, now)) });
            if (emptied && this.currentSolves.length === 0) this.selectSession(solves.taken.find((s) => isDated(s.createdAt))!.sessionId);
        }
        if (spare && solves.added && this.currentSolves.length === 0) {
            const newest = incoming.solves.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
            this.selectSession(newest.sessionId);
            this.apply({ sessions: [deleteRecord(spare, now)] });
        }
        this.lastImport = { ...before, touched: new Set([...sessions.taken, ...solves.taken, ...old, ...(spare ? [spare] : [])].map((r) => r.id)) };
        const homes = this.liveSessions.filter((s) => filled.has(s.id));
        return { added: solves.added, known: new Set(incoming.solves.map((s) => s.id)).size - solves.added, replaced: old.length, homes };
    }

    private lastImport: { sessions: Session[]; solves: Solve[]; sessionId: string | undefined; touched: Set<string> } | null = null;

    undoImport() {
        const last = this.lastImport;
        if (!last) return;
        this.lastImport = null;
        const now = this.now();
        const undone = <T extends SyncFields>(then: readonly T[], current: readonly T[]): T[] => {
            const byId = new Map(then.map((r) => [r.id, r]));
            return current
                .filter((r) => last.touched.has(r.id) && byId.get(r.id) !== r)
                .map((r) => {
                    const own = byId.get(r.id);
                    return own ? { ...own, updatedAt: Math.max(now, r.updatedAt + 1) } : deleteRecord(r, now);
                });
        };
        this.apply({ sessions: undone(last.sessions, this.sessions), solves: undone(last.solves, this.solves) });
        if (last.sessionId) this.selectSession(last.sessionId);
    }

    selectSession(id: string) {
        if (this.liveSessions.some((s) => s.id === id)) this.setPrefs({ sessionId: id });
    }

    createSession(name: string, event: EventId = "333"): Session {
        const session = newSession(name, event, this.now());
        this.apply({ sessions: [session] });
        this.setPrefs({ sessionId: session.id });
        return session;
    }

    nameTaken(name: string, exceptId?: string): boolean {
        return this.liveSessions.some((s) => s.id !== exceptId && sameName(s.name, name));
    }

    editSession(id: string, edit: Pick<Session, "name" | "event">) {
        const session = this.liveSessions.find((s) => s.id === id);
        if (!session) return;
        const now = this.now();
        const solves = this.solves.filter((s) => s.sessionId === id && s.event !== edit.event);
        this.apply({
            sessions: [editSession(session, edit, now)],
            solves: solves.map((s) => ({ ...s, event: edit.event, updatedAt: Math.max(now, s.updatedAt + 1) })),
        });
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
