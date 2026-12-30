import { STAGES } from "./stages";

export const SCHEMA_VERSION = 1;

export const EVENTS = ["333", "222", "444", "555", "666", "777", "333bf", "333oh", "clock", "minx", "pyram", "skewb", "sq1", "444bf", "555bf", "fto"] as const;
export type EventId = (typeof EVENTS)[number];

export const PENALTIES = ["OK", "+2", "DNF"] as const;
export type Penalty = (typeof PENALTIES)[number];

export interface SyncFields {
    id: string;
    createdAt: number;
    updatedAt: number;
    deletedAt: number | null;
}

export interface Session extends SyncFields {
    schemaVersion: typeof SCHEMA_VERSION;
    name: string;
    event: EventId;
}

export interface Solve extends SyncFields {
    schemaVersion: typeof SCHEMA_VERSION;
    sessionId: string;
    event: EventId;
    scramble: string;
    timeMs: number;
    penalty: Penalty;
    favorite: boolean;
    stages: number[] | null;
}

export type SolveEdit = Partial<Pick<Solve, "penalty" | "favorite" | "stages">>;

export const MAX_TIME_MS = 24 * 60 * 60 * 1000;
export const MAX_NAME_LENGTH = 40;

const UNDATED_BEFORE = 24 * 60 * 60 * 1000;

export function isDated(at: number): boolean {
    return at >= UNDATED_BEFORE;
}

export function newId(): string {
    if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
    return uuidFromBytes(crypto.getRandomValues(new Uint8Array(16)));
}

export function uuidFromBytes(bytes: Uint8Array): string {
    const b = Uint8Array.from(bytes);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function newSession(name: string, event: EventId = "333", now = Date.now()): Session {
    return {
        schemaVersion: SCHEMA_VERSION,
        id: newId(),
        name: cleanName(name),
        event,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
    };
}

export function newSolve(
    fields: { sessionId: string; event: EventId; scramble: string; timeMs: number },
    now = Date.now(),
): Solve {
    return {
        schemaVersion: SCHEMA_VERSION,
        id: newId(),
        sessionId: fields.sessionId,
        event: fields.event,
        scramble: fields.scramble,
        timeMs: checkTimeMs(Math.round(fields.timeMs)),
        penalty: "OK",
        favorite: false,
        stages: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
    };
}

export function checkTimeMs(value: unknown): number {
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0 || value > MAX_TIME_MS)
        throw new SchemaError("timeMs", "must be a positive whole number of milliseconds, at most a day");
    return value;
}

export function checkStages(value: unknown, timeMs: number): number[] | null {
    if (value === undefined || value === null) return null;
    if (!Array.isArray(value) || value.length === 0 || value.length > STAGES.length) throw new SchemaError("stages", `must be 1 to ${STAGES.length} times`);
    value.forEach((end, i) => {
        if (!Number.isSafeInteger(end) || end < (i ? value[i - 1] : 0) || end > timeMs)
            throw new SchemaError("stages", "must be whole milliseconds that never go down or pass the time");
    });
    return [...value];
}

export function editSolve(solve: Solve, edit: SolveEdit, now = Date.now()): Solve {
    return { ...solve, ...edit, updatedAt: Math.max(now, solve.updatedAt + 1) };
}

export function deleteRecord<T extends SyncFields>(record: T, now = Date.now()): T {
    const at = Math.max(now, record.updatedAt + 1);
    return { ...record, deletedAt: at, updatedAt: at };
}

export function restoreRecord<T extends SyncFields>(record: T, now = Date.now()): T {
    return { ...record, deletedAt: null, updatedAt: Math.max(now, record.updatedAt + 1) };
}

export function editSession(session: Session, edit: Pick<Session, "name" | "event">, now = Date.now()): Session {
    return { ...session, name: cleanName(edit.name), event: edit.event, updatedAt: Math.max(now, session.updatedAt + 1) };
}

export function cleanName(name: string): string {
    const trimmed = name.trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH);
    if (!trimmed) throw new SchemaError("name", "must not be empty");
    return trimmed;
}

export function sameName(a: string, b: string): boolean {
    const plain = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
    return plain(a) === plain(b);
}

export function newerOf<T extends SyncFields>(a: T, b: T): T {
    if (a.id !== b.id) throw new SchemaError("id", "records differ");
    if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
    if ((a.deletedAt === null) !== (b.deletedAt === null)) return a.deletedAt !== null ? a : b;
    const ka = canonical(a);
    const kb = canonical(b);
    return ka >= kb ? a : b;
}

function canonical(record: object): string {
    const o = record as Record<string, unknown>;
    return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
}

export class SchemaError extends Error {
    constructor(
        readonly field: string,
        problem: string,
    ) {
        super(`${field} ${problem}`);
    }
}

type Json = Record<string, unknown>;

function record(value: unknown): Json {
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new SchemaError("record", "must be an object");
    return value as Json;
}

function text(o: Json, field: string): string {
    const v = o[field];
    if (typeof v !== "string") throw new SchemaError(field, "must be a string");
    return v;
}

function instant(o: Json, field: string): number {
    const v = o[field];
    if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) throw new SchemaError(field, "must be epoch milliseconds");
    return v;
}

function oneOf<T extends string>(o: Json, field: string, allowed: readonly T[]): T {
    const v = o[field];
    if (!allowed.includes(v as T)) throw new SchemaError(field, `must be one of ${allowed.join(", ")}`);
    return v as T;
}

function syncFields(o: Json): SyncFields {
    if (o.schemaVersion !== SCHEMA_VERSION) throw new SchemaError("schemaVersion", `must be ${SCHEMA_VERSION}`);
    const id = text(o, "id");
    if (!id) throw new SchemaError("id", "must not be empty");
    const createdAt = instant(o, "createdAt");
    const updatedAt = instant(o, "updatedAt");
    if (updatedAt < createdAt) throw new SchemaError("updatedAt", "must not be before createdAt");
    const deletedAt = o.deletedAt === null ? null : instant(o, "deletedAt");
    return { id, createdAt, updatedAt, deletedAt };
}

export function parseSession(value: unknown): Session {
    const o = record(value);
    return {
        schemaVersion: SCHEMA_VERSION,
        ...syncFields(o),
        name: cleanName(text(o, "name")),
        event: oneOf(o, "event", EVENTS),
    };
}

export function parseSolve(value: unknown): Solve {
    const o = record(value);
    const timeMs = checkTimeMs(o.timeMs);
    if (typeof o.favorite !== "boolean") throw new SchemaError("favorite", "must be a boolean");
    const sessionId = text(o, "sessionId");
    if (!sessionId) throw new SchemaError("sessionId", "must not be empty");
    return {
        schemaVersion: SCHEMA_VERSION,
        ...syncFields(o),
        sessionId,
        event: oneOf(o, "event", EVENTS),
        scramble: text(o, "scramble"),
        timeMs,
        penalty: oneOf(o, "penalty", PENALTIES),
        favorite: o.favorite,
        stages: checkStages(o.stages, timeMs),
    };
}
