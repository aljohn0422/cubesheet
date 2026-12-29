import { isDated, type Solve } from "./schema";
import { bestSingle, formatDay, formatResult, formatSolve, RECORDS_AFTER, result, rollingAverage, trimmedIndexes, type Result } from "./stats";

export interface Row {
    solve: Solve;
    number: number;
    result: Result;
    ao5: Result | null;
    ao12: Result | null;
    ao100: Result | null;
}

export const AVERAGE_SIZES = [5, 12, 100] as const;
export type AverageSize = (typeof AVERAGE_SIZES)[number];

export function averageOf(row: Row, n: AverageSize): Result | null {
    if (n === 5) return row.ao5;
    return n === 12 ? row.ao12 : row.ao100;
}

export type RecordSize = 1 | AverageSize;
export const RECORD_SIZES: readonly RecordSize[] = [1, ...AVERAGE_SIZES];

export function valueOf(row: Row, n: RecordSize): Result | null {
    return n === 1 ? row.result : averageOf(row, n);
}

export function sizeName(n: RecordSize): string {
    return n === 1 ? "單次" : `ao${n}`;
}

export function isTime(r: Result | null): r is number {
    return typeof r === "number";
}

export function history(solves: readonly Solve[]): Row[] {
    const results = solves.map(result);
    const ao5 = rollingAverage(results, 5);
    const ao12 = rollingAverage(results, 12);
    const ao100 = rollingAverage(results, 100);
    return solves.map((solve, i) => ({ solve, number: i + 1, result: results[i], ao5: ao5[i], ao12: ao12[i], ao100: ao100[i] }));
}

export function bestRow(rows: readonly Row[], of: (row: Row) => Result | null): Row | null {
    let best: Row | null = null;
    let fastest = Infinity;
    for (const row of rows) {
        const value = of(row);
        if (!isTime(value) || value >= fastest) continue;
        best = row;
        fastest = value;
    }
    return best;
}

export interface PastRecord {
    row: Row;
    value: number;
    gain: number | null;
}

export function pastRecords(rows: readonly Row[], n: RecordSize): PastRecord[] {
    const past: PastRecord[] = [];
    let fastest = Infinity;
    let latest: PastRecord | null = null;
    for (const row of rows) {
        const value = valueOf(row, n);
        if (!isTime(value) || value >= fastest) continue;
        fastest = value;
        latest = { row, value, gain: null };
        if (row.number <= RECORDS_AFTER) continue;
        if (past.length && daySlot(past[past.length - 1].row) === daySlot(row)) past.pop();
        past.push(latest);
    }
    if (!past.length && latest) past.push(latest);
    return past.map((p, i) => ({ ...p, gain: i ? past[i - 1].value - p.value : null })).reverse();
}

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;
const APART = 100;

export interface Form {
    n: AverageSize;
    value: Result;
    line: (Result | null)[];
    from: number;
    earlier: { at: number; value: number } | null;
}

export function currentForm(rows: readonly Row[]): Form | null {
    const n = rows.length >= 2 * APART ? 100 : rows.length >= 12 ? 12 : 5;
    const last = rows.at(-1);
    const value = last ? averageOf(last, n) : null;
    if (!last || value === null) return null;
    const apart = rows.slice(n - 1, Math.max(0, rows.length - APART)).filter((row) => isDated(row.solve.createdAt) && isTime(averageOf(row, n)));
    const row = apart.findLast((r) => r.solve.createdAt <= last.solve.createdAt - MONTH_MS) ?? apart[0];
    const before = row ? averageOf(row, n) : null;
    return {
        n,
        value,
        line: rows.slice(n - 1).map((r) => averageOf(r, n)),
        from: rows[n - 1].solve.createdAt,
        earlier: row && isTime(before) ? { at: row.solve.createdAt, value: before } : null,
    };
}

export interface Look {
    n: AverageSize;
    at: "now" | "best" | { id: string };
}

export interface AverageView {
    title: string;
    n: AverageSize;
    value: Result;
    made: { row: Row; trimmed: boolean }[];
}

export function averageView(rows: readonly Row[], look: Look): AverageView | null {
    const { n, at } = look;
    const end = at === "now" ? rows.at(-1) : at === "best" ? bestRow(rows, (row) => averageOf(row, n)) : rows.find((row) => row.solve.id === at.id);
    const value = end ? averageOf(end, n) : null;
    if (!end || value === null) return null;
    const kept = rows.slice(end.number - n, end.number);
    const trimmed = trimmedIndexes(kept.map((row) => row.result));
    const name = at === "now" ? "目前 " : at === "best" ? "最佳 " : "";
    return { title: `${name}ao${n}`, n, value, made: kept.map((row, i) => ({ row, trimmed: trimmed.has(i) })) };
}

export function averageText(view: AverageView): string {
    const lines = view.made.map(({ row, trimmed }, i) => {
        const time = formatSolve(row.solve);
        return `${i + 1}. ${trimmed ? `(${time})` : time}   ${row.solve.scramble.replaceAll("\n", " ")}`.trimEnd();
    });
    return [`ao${view.n}: ${formatResult(view.value)}`, formatDay(view.made[view.made.length - 1].row.solve.createdAt), "", ...lines].join("\n");
}

export function singleText(row: Row): string {
    return [`單次: ${formatSolve(row.solve)}`, formatDay(row.solve.createdAt), "", row.solve.scramble].join("\n").trimEnd();
}

export type Filter = "all" | "favorite" | "penalty";

export function matches(row: Row, filter: Filter): boolean {
    if (filter === "favorite") return row.solve.favorite;
    return filter === "all" || row.solve.penalty !== "OK";
}

export type Order = "newest" | "fastest";

export interface Held {
    id: string;
    result: Result;
}

export function arrange(rows: readonly Row[], filter: Filter, order: Order, held: Held | null = null): Row[] {
    const kept = rows.filter((row) => matches(row, filter) || row.solve.id === held?.id);
    if (order === "newest") return kept.reverse();
    const time = (row: Row) => {
        const r = row.solve.id === held?.id ? held.result : row.result;
        return r === "DNF" ? Infinity : r;
    };
    return kept.sort((a, b) => {
        const [ta, tb] = [time(a), time(b)];
        return ta === tb ? b.number - a.number : ta - tb;
    });
}

const NO_DATE = "—";
const DAY_MS = 24 * 60 * 60 * 1000;

const DAY_STARTS_AT = 4;

function practiceDate(at: number): Date {
    const d = new Date(at);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < DAY_STARTS_AT ? 1 : 0));
}

function dayNumber(at: number): number {
    const d = practiceDate(at);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

function daySlot(row: Row): number {
    return isDated(row.solve.createdAt) ? dayNumber(row.solve.createdAt) : 0;
}

export function dateLabel(at: number | Date, now = Date.now()): string {
    if (!isDated(Number(at))) return NO_DATE;
    const d = new Date(at);
    const day = `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
    return d.getFullYear() === new Date(now).getFullYear() ? day : `${d.getFullYear()} 年 ${day}`;
}

export function dayLabel(at: number, now = Date.now()): string {
    if (!isDated(at)) return NO_DATE;
    const ago = dayNumber(now) - dayNumber(at);
    if (ago === 0) return "今天";
    return ago === 1 ? "昨天" : shortDate(practiceDate(at), now);
}

export function shortDate(at: number | Date, now = Date.now()): string {
    if (!isDated(Number(at))) return NO_DATE;
    const d = new Date(at);
    const day = `${d.getMonth() + 1}/${d.getDate()}`;
    return d.getFullYear() === new Date(now).getFullYear() ? day : `${d.getFullYear()}/${day}`;
}

export function clockLabel(at: number): string {
    if (!isDated(at)) return "";
    const d = new Date(at);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export interface Day {
    slot: number;
    title: string;
    rows: Row[];
    mean: number | null;
    best: number | null;
    finished: number;
}

export function practiceDays(rows: readonly Row[], now = Date.now()): Day[] {
    const bySlot = new Map<number, Row[]>();
    for (const row of rows) {
        const slot = daySlot(row);
        const inSlot = bySlot.get(slot);
        if (inSlot) inSlot.push(row);
        else bySlot.set(slot, [row]);
    }
    return [...bySlot]
        .sort((a, b) => b[0] - a[0])
        .map(([slot, inSlot]) => {
            const results = inSlot.map((row) => row.result);
            return {
                slot,
                title: dayLabel(inSlot[0].solve.createdAt, now),
                rows: [...inSlot].reverse(),
                mean: mean(results),
                best: bestSingle(results),
                finished: results.filter(isTime).length,
            };
        });
}

export const UNITS = ["day", "week", "month"] as const;
export type Unit = (typeof UNITS)[number];

export interface Period {
    slot: number;
    start: Date;
    count: number;
    mean: number | null;
    last: string;
}

function slotOf(at: number, unit: Unit): number {
    const d = practiceDate(at);
    if (unit === "month") return d.getFullYear() * 12 + d.getMonth();
    return unit === "day" ? dayNumber(at) : Math.floor((dayNumber(at) + 3) / 7);
}

function slotStart(slot: number, unit: Unit): Date {
    if (unit === "month") return new Date(Math.floor(slot / 12), slot % 12, 1);
    const utc = new Date((unit === "day" ? slot : slot * 7 - 3) * DAY_MS);
    return new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate());
}

export function mean(results: readonly Result[]): number | null {
    const times = results.filter(isTime);
    if (!times.length) return null;
    return Math.round(times.reduce((a, b) => a + b, 0) / times.length / 10) * 10;
}

export function periods(all: readonly Row[], since: number, maxSlots: number): { unit: Unit; list: Period[] } {
    const rows = all.filter((row) => isDated(row.solve.createdAt));
    const from = Math.max(0, since - (all.length - rows.length));
    if (from >= rows.length) return { unit: "day", list: [] };
    const span = (u: Unit) => slotOf(rows[rows.length - 1].solve.createdAt, u) - slotOf(rows[from].solve.createdAt, u) + 1;
    const unit = UNITS.find((u) => span(u) <= maxSlots) ?? "month";
    const first = slotOf(rows[from].solve.createdAt, unit);
    let start = from;
    while (start > 0 && slotOf(rows[start - 1].solve.createdAt, unit) === first) start--;
    const bySlot = new Map<number, Row[]>();
    for (const row of rows.slice(start)) {
        const slot = slotOf(row.solve.createdAt, unit);
        const inSlot = bySlot.get(slot);
        if (inSlot) inSlot.push(row);
        else bySlot.set(slot, [row]);
    }
    const list = [...bySlot]
        .sort((a, b) => a[0] - b[0])
        .map(([slot, inSlot]) => ({
            slot,
            start: slotStart(slot, unit),
            count: inSlot.length,
            mean: mean(inSlot.map((r) => r.result)),
            last: inSlot[inSlot.length - 1].solve.id,
        }));
    return { unit, list };
}

export function periodLabel(start: Date, unit: Unit, now = Date.now()): string {
    if (unit === "day") return dateLabel(start, now);
    return unit === "week" ? `${dateLabel(start, now)}那週` : `${start.getFullYear()} 年 ${start.getMonth() + 1} 月`;
}

const STEPS = [500, 1000, 2000, 5000, 10000, 20000, 30000, 60000, 120000, 300000, 600000, 1800000, 3600000];

function stepFor(span: number, most: number, smallest: number): number {
    return STEPS.find((step) => step >= smallest && span / step <= most) ?? Math.ceil(span / most / 3600000) * 3600000;
}

export function ticks(low: number, high: number, most: number): number[] {
    const step = stepFor(high - low, most, 500);
    const out: number[] = [];
    for (let v = Math.ceil(low / step) * step; v <= high; v += step) out.push(v);
    return out;
}

export function axisLabel(ms: number): string {
    if (ms < 60000) return String(ms / 1000);
    return `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;
}

export interface Histogram {
    step: number;
    bins: { from: number; count: number }[];
}

export function histogram(times: readonly number[], most: number): Histogram {
    if (!times.length) return { step: 1000, bins: [] };
    const low = times.reduce((a, b) => Math.min(a, b));
    const high = times.reduce((a, b) => Math.max(a, b));
    const step = stepFor(high - low, most, 1000);
    const first = Math.floor(low / step);
    const bins = Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => ({ from: (first + i) * step, count: 0 }));
    for (const time of times) bins[Math.floor(time / step) - first].count++;
    return { step, bins };
}

export function deviation(times: readonly number[]): number | null {
    if (times.length < 2) return null;
    const middle = times.reduce((a, b) => a + b, 0) / times.length;
    return Math.sqrt(times.reduce((sum, t) => sum + (t - middle) ** 2, 0) / (times.length - 1));
}

export const SHARE_WINDOW = 100;

export function shareUnder(rows: readonly Row[], under: number): { row: Row; percent: number }[] {
    const hit = (row: Row) => (isTime(row.result) && row.result < under ? 1 : 0);
    let hits = 0;
    return rows.flatMap((row, i) => {
        hits += hit(row) - (i >= SHARE_WINDOW ? hit(rows[i - SHARE_WINDOW]) : 0);
        return i >= SHARE_WINDOW - 1 ? [{ row, percent: (hits / SHARE_WINDOW) * 100 }] : [];
    });
}

function median(times: readonly number[]): number {
    const sorted = [...times].sort((a, b) => a - b);
    const half = sorted.length >> 1;
    return sorted.length % 2 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

export function goals(rows: readonly Row[]): { usual: number; choices: number[] } {
    const times = rows.slice(-SHARE_WINDOW).map((row) => row.result).filter(isTime);
    const middle = times.length ? median(times) : 0;
    const step = middle >= 30000 ? 5000 : 1000;
    const usual = Math.max(step, Math.floor(middle / step) * step);
    return { usual, choices: [-2, -1, 0, 1, 2].map((k) => usual + k * step).filter((v) => v > 0) };
}

const REST_MS = 30 * 60 * 1000;
export const WARM_GROUP = 5;
const WARM_SOLVES = 25;

export function warmUp(all: readonly Row[]): { sittings: number; offsets: number[] } {
    const rows = all.filter((row) => isDated(row.solve.createdAt));
    const sittings: number[][] = [];
    rows.forEach((row, i) => {
        if (i === 0 || row.solve.createdAt - rows[i - 1].solve.createdAt >= REST_MS) sittings.push([]);
        if (isTime(row.result)) sittings[sittings.length - 1].push(row.result);
    });
    const long = sittings.filter((times) => times.length >= WARM_SOLVES).map((times) => ({ times, middle: median(times) }));
    const offsets = Array.from({ length: WARM_SOLVES / WARM_GROUP }, (_, k) => {
        const total = long.reduce((sum, { times, middle }) => {
            const group = times.slice(k * WARM_GROUP, (k + 1) * WARM_GROUP);
            return sum + group.reduce((a, b) => a + b, 0) / WARM_GROUP - middle;
        }, 0);
        return long.length ? total / long.length : 0;
    });
    return { sittings: long.length, offsets };
}

export function signedSeconds(ms: number): string {
    const tenths = Math.round(ms / 100);
    if (tenths === 0) return "0.0";
    return `${tenths > 0 ? "+" : "−"}${(Math.abs(tenths) / 10).toFixed(1)}`;
}
