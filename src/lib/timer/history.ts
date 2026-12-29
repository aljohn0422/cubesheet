import type { Solve } from "./schema";
import { formatDay, formatResult, formatSolve, result, rollingAverage, trimmedIndexes, type Result } from "./stats";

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
        return `${i + 1}. ${trimmed ? `(${time})` : time}   ${row.solve.scramble}`.trimEnd();
    });
    return [`ao${view.n}: ${formatResult(view.value)}`, formatDay(view.made[view.made.length - 1].row.solve.createdAt), "", ...lines].join("\n");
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

const DAY_MS = 24 * 60 * 60 * 1000;

function dayNumber(date: Date): number {
    return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

export function dateLabel(at: number | Date, now = Date.now()): string {
    const d = new Date(at);
    const day = `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
    return d.getFullYear() === new Date(now).getFullYear() ? day : `${d.getFullYear()} 年 ${day}`;
}

export function dayLabel(at: number | Date, now = Date.now()): string {
    const ago = dayNumber(new Date(now)) - dayNumber(new Date(at));
    if (ago === 0) return "今天";
    return ago === 1 ? "昨天" : dateLabel(at, now);
}

export function shortDate(at: number | Date, now = Date.now()): string {
    const d = new Date(at);
    const day = `${d.getMonth() + 1}/${d.getDate()}`;
    return d.getFullYear() === new Date(now).getFullYear() ? day : `${d.getFullYear()}/${day}`;
}

export function clockLabel(at: number): string {
    const d = new Date(at);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export interface DayGroup {
    title: string;
    rows: Row[];
}

export function groupByDay(rows: readonly Row[], now = Date.now()): DayGroup[] {
    const groups: DayGroup[] = [];
    for (const row of rows) {
        const title = dayLabel(row.solve.createdAt, now);
        const last = groups.at(-1);
        if (last?.title === title) last.rows.push(row);
        else groups.push({ title, rows: [row] });
    }
    return groups;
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
    const d = new Date(at);
    if (unit === "month") return d.getFullYear() * 12 + d.getMonth();
    return unit === "day" ? dayNumber(d) : Math.floor((dayNumber(d) + 3) / 7);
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

export function periods(rows: readonly Row[], from: number, maxSlots: number): { unit: Unit; list: Period[] } {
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

export function daySums(rows: readonly Row[], now = Date.now()): Map<string, { count: number; mean: number | null }> {
    const days = new Map<string, Result[]>();
    for (const row of rows) {
        const title = dayLabel(row.solve.createdAt, now);
        const results = days.get(title);
        if (results) results.push(row.result);
        else days.set(title, [row.result]);
    }
    return new Map([...days].map(([title, results]) => [title, { count: results.length, mean: mean(results) }]));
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

export function warmUp(rows: readonly Row[]): { sittings: number; offsets: number[] } {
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
