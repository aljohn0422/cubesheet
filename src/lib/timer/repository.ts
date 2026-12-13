import { parseSession, parseSolve, type Session, type Solve } from "./schema";

export interface Snapshot {
    sessions: Session[];
    solves: Solve[];
    rejected: number;
}

export interface Changes {
    sessions?: Session[];
    solves?: Solve[];
}

export interface TimerRepository {
    load(): Promise<Snapshot>;
    save(changes: Changes): Promise<void>;
}

function parseAll<T>(values: unknown[], parse: (v: unknown) => T): { ok: T[]; rejected: number } {
    const ok: T[] = [];
    let rejected = 0;
    for (const value of values) {
        try {
            ok.push(parse(value));
        } catch {
            rejected++;
        }
    }
    return { ok, rejected };
}

export function snapshotOf(raw: { sessions: unknown[]; solves: unknown[] }): Snapshot {
    const sessions = parseAll(raw.sessions, parseSession);
    const solves = parseAll(raw.solves, parseSolve);
    return { sessions: sessions.ok, solves: solves.ok, rejected: sessions.rejected + solves.rejected };
}

export class MemoryRepository implements TimerRepository {
    sessions = new Map<string, unknown>();
    solves = new Map<string, unknown>();

    async load(): Promise<Snapshot> {
        return snapshotOf({ sessions: [...this.sessions.values()], solves: [...this.solves.values()] });
    }

    async save(changes: Changes): Promise<void> {
        for (const s of changes.sessions ?? []) this.sessions.set(s.id, structuredClone(s));
        for (const s of changes.solves ?? []) this.solves.set(s.id, structuredClone(s));
    }
}

const DB_NAME = "cubesheet-timer";
const DB_VERSION = 1;
const STORES = ["sessions", "solves"] as const;

function request<T>(req: IDBRequest<T>): Promise<T> {
    return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function openDb(): Promise<IDBDatabase> {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of STORES) {
            const store = db.createObjectStore(name, { keyPath: "id" });
            store.createIndex("updatedAt", "updatedAt");
            if (name === "solves") store.createIndex("sessionId", "sessionId");
        }
    };
    return request(req);
}

export class IndexedDbRepository implements TimerRepository {
    private db = openDb();

    async load(): Promise<Snapshot> {
        const db = await this.db;
        const tx = db.transaction(STORES, "readonly");
        const [sessions, solves] = await Promise.all(STORES.map((name) => request(tx.objectStore(name).getAll())));
        return snapshotOf({ sessions, solves });
    }

    async save(changes: Changes): Promise<void> {
        const db = await this.db;
        const tx = db.transaction(STORES, "readwrite");
        for (const s of changes.sessions ?? []) tx.objectStore("sessions").put(s);
        for (const s of changes.solves ?? []) tx.objectStore("solves").put(s);
        await new Promise<void>((resolve, reject) => {
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error);
        });
    }
}
