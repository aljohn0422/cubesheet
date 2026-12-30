import { csTimerEvent } from "./events";
import { namedEvent } from "./scramble-event";
import { snapshotOf } from "./repository";
import { cleanName, isDated, MAX_TIME_MS, newSession, newSolve, uuidFromBytes, type Penalty, type Session, type Solve, type SyncFields } from "./schema";

const APP = "cubesheet-timer";
const FORMAT = 1;

export interface Incoming {
    sessions: Session[];
    solves: Solve[];
    otherEvents: number;
    broken: number;
    elsewhere: number;
    fromBackup: boolean;
}

export type TransferProblem = "unreadable" | "newer" | "empty";

export class TransferError extends Error {
    constructor(readonly problem: TransferProblem) {
        super(problem);
    }
}

export function backupText(sessions: readonly Session[], solves: readonly Solve[], now = Date.now()): string {
    const live = sessions.filter((s) => s.deletedAt === null);
    const ids = new Set(live.map((s) => s.id));
    const kept = solves.filter((s) => s.deletedAt === null && ids.has(s.sessionId));
    return JSON.stringify({ app: APP, format: FORMAT, exportedAt: now, sessions: live, solves: kept });
}

export function backupName(now = Date.now()): string {
    const d = new Date(now);
    const two = (n: number) => String(n).padStart(2, "0");
    return `${APP}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
}

export const isTime = (ms: number) => ms > 0 && ms <= MAX_TIME_MS;

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

function parsed(value: unknown): unknown {
    if (typeof value !== "string") return value;
    try {
        return JSON.parse(value);
    } catch {
        return undefined;
    }
}

export function readTransfer(text: string, now = Date.now()): Incoming {
    const file = parsed(text.replace(/^\uFEFF/, ""));
    if (!isObject(file)) throw new TransferError("unreadable");
    const incoming = file.app === APP ? readBackup(file) : readCsTimer(file, now);
    if (incoming.solves.length + incoming.sessions.length + incoming.otherEvents + incoming.broken === 0) throw new TransferError("empty");
    return incoming;
}

function readBackup(file: Json): Incoming {
    if (typeof file.format !== "number" || !Array.isArray(file.sessions) || !Array.isArray(file.solves)) throw new TransferError("unreadable");
    if (file.format > FORMAT) throw new TransferError("newer");
    const { sessions, solves, rejected } = snapshotOf({ sessions: file.sessions, solves: file.solves });
    const live = sessions.filter((s) => s.deletedAt === null);
    const ids = new Set(live.map((s) => s.id));
    const kept = solves.filter((s) => s.deletedAt === null);
    const housed = kept.filter((s) => ids.has(s.sessionId));
    return { sessions: live, solves: housed, otherEvents: 0, broken: rejected + kept.length - housed.length, elsewhere: 0, fromBackup: true };
}

const HASH_PRIMES = [0x9e3779b1, 0x85ebca77, 0xc2b2ae3d, 0x27d4eb2f];

export function hashedId(text: string): string {
    const bytes = new Uint8Array(16);
    const view = new DataView(bytes.buffer);
    HASH_PRIMES.forEach((prime, part) => {
        let h = 0x811c9dc5 ^ prime;
        for (let i = 0; i < text.length; i++) {
            h = Math.imul(h ^ text.charCodeAt(i), prime);
            h ^= h >>> 15;
        }
        h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
        h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
        view.setUint32(part * 4, (h ^ (h >>> 16)) >>> 0);
    });
    return uuidFromBytes(bytes);
}

const CUBETIME = "CubeTime Export - ";

function csTimerSessionName(info: Json, key: string): string {
    const name = typeof info.name === "string" || typeof info.name === "number" ? String(info.name).trim() : "";
    try {
        return cleanName(name && !/^\d+$/.test(name) ? name : `csTimer ${name || key}`);
    } catch {
        return `csTimer ${key}`;
    }
}

interface CsTimerSolve {
    timeMs: number;
    penalty: Penalty;
    scramble: string;
    date: number | null;
}

export const csTimerMark = (date: number | null, timeMs: number, scramble: string) => `cstimer solve ${date ?? ""} ${timeMs} ${scramble}`;

function csTimerSolve(value: unknown): CsTimerSolve | null {
    if (!Array.isArray(value) || !Array.isArray(value[0])) return null;
    const [penalty, time] = value[0];
    if (typeof penalty !== "number" || typeof time !== "number") return null;
    const timeMs = Math.round(time);
    if (!isTime(timeMs) || (penalty > 0 && penalty !== 2000)) return null;
    const date = typeof value[3] === "number" && value[3] > 0 && Number.isSafeInteger(Math.round(value[3] * 1000)) ? Math.round(value[3] * 1000) : null;
    return {
        timeMs,
        penalty: penalty < 0 ? "DNF" : penalty === 2000 ? "+2" : "OK",
        scramble: typeof value[1] === "string" ? value[1].trim() : "",
        date,
    };
}

function readCsTimer(file: Json, now: number): Incoming {
    const keys = Object.keys(file).filter((k) => /^session\d+$/.test(k));
    if (keys.length === 0) throw new TransferError("unreadable");
    const properties = parsed(file.properties);
    const data = isObject(properties) ? parsed(properties.sessionData) : undefined;
    const incoming: Incoming = { sessions: [], solves: [], otherEvents: 0, broken: 0, elsewhere: 0, fromBackup: false };
    const seen = new Map<string, number>();

    for (const key of keys) {
        const number = key.slice("session".length);
        const list = parsed(file[key]);
        if (!Array.isArray(list) || list.length === 0) continue;
        const info = isObject(data) && isObject(data[number]) ? { ...data[number] } : {};
        const fromCubeTime = typeof info.name === "string" && info.name.startsWith(CUBETIME);
        if (fromCubeTime) info.name = String(info.name).slice(CUBETIME.length).trim() || "CubeTime";
        const type = (isObject(info.opt) ? info.opt.scrType : undefined) ?? info.scrType ?? info.scr ?? "333";
        const listed = csTimerEvent(String(type));
        if (!listed) {
            incoming.otherEvents += list.length;
            continue;
        }
        const event = fromCubeTime ? namedEvent(listed, String(info.name)) : listed;
        const read = list.map(csTimerSolve);
        const good = read.filter((s) => s !== null);
        incoming.broken += read.length - good.length;
        if (good.length === 0) continue;

        const sessionId = hashedId(fromCubeTime ? `cubetime session ${listed} ${info.name}` : `cstimer session ${number}`);
        const firstDated = good.findIndex((s) => s.date !== null);
        let at = firstDated < 0 ? 0 : Math.max(0, good[firstDated].date! - firstDated - 1);
        const solves = good.map((s): Solve => {
            const sameSecond = s.date !== null && at >= s.date && at < s.date + 1000;
            at = s.date === null || sameSecond ? at + 1 : s.date;
            const mark = csTimerMark(s.date, s.timeMs, s.scramble);
            const copy = (seen.get(mark) ?? 0) + 1;
            seen.set(mark, copy);
            return {
                ...newSolve({ sessionId, event, scramble: s.scramble, timeMs: s.timeMs }, at),
                id: hashedId(`${mark} ${copy}`),
                penalty: s.penalty,
            };
        });
        const createdAt = firstDated < 0 ? now : solves.reduce((first, s) => Math.min(first, s.createdAt), Infinity);
        incoming.sessions.push({ ...newSession(fromCubeTime ? cleanName(String(info.name)) : csTimerSessionName(info, number), event, createdAt), id: sessionId });
        for (const solve of solves) incoming.solves.push(solve);
    }
    return incoming;
}

export const sameSolve = (s: Pick<Solve, "scramble" | "timeMs">) => `${Math.floor(s.timeMs / 10)} ${s.scramble}`;

export function rehouse(incoming: Incoming, homes: ReadonlyMap<string, Session>, mine: readonly Solve[]): Incoming {
    const byId = new Map(mine.filter((s) => s.deletedAt === null).map((s) => [s.id, s]));
    const lastUndated = new Map<string, number>();
    for (const s of mine) if (!isDated(s.createdAt)) lastUndated.set(s.sessionId, Math.max(lastUndated.get(s.sessionId) ?? 0, s.createdAt));
    let elsewhere = 0;
    const solves = incoming.solves.map((s) => {
        const home = homes.get(s.sessionId);
        if (!home) return s;
        const own = byId.get(s.id);
        if (own) {
            if (own.sessionId !== home.id) elsewhere++;
            return own;
        }
        const at = isDated(s.createdAt) ? s.createdAt : (lastUndated.get(home.id) ?? 0) + 1;
        if (!isDated(at)) lastUndated.set(home.id, at);
        return { ...s, sessionId: home.id, event: home.event, createdAt: at, updatedAt: at };
    });
    return { ...incoming, sessions: incoming.sessions.filter((s) => !homes.has(s.id)), solves, elsewhere };
}

export function takeIncoming<T extends SyncFields>(mine: readonly T[], theirs: readonly T[], now: number): { taken: T[]; added: number } {
    const byId = new Map(mine.map((r) => [r.id, r]));
    const taken: T[] = [];
    let added = 0;
    for (const record of new Map(theirs.map((r) => [r.id, r])).values()) {
        const own = byId.get(record.id);
        if (!own || own.deletedAt !== null) added++;
        if (!own) taken.push(record);
        else if (own.deletedAt !== null) taken.push({ ...record, updatedAt: Math.max(now, own.updatedAt + 1) });
        else if (record.updatedAt > own.updatedAt) taken.push(record);
    }
    return { taken, added };
}

export function settleIncoming<T extends SyncFields>(mine: readonly T[], taken: readonly T[]): { fresh: T[]; edited: T[] } {
    const byId = new Map(mine.map((r) => [r.id, r]));
    const fresh: T[] = [];
    const edited: T[] = [];
    for (const record of taken) {
        const own = byId.get(record.id);
        if (own && own.updatedAt >= record.updatedAt) edited.push(own);
        else fresh.push(record);
    }
    return { fresh, edited };
}
