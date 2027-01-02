import { isDated, type Penalty, type Solve } from "./schema";

export type Result = number | "DNF";

export function result(solve: Pick<Solve, "timeMs" | "penalty">): Result {
    if (solve.penalty === "DNF") return "DNF";
    return Math.floor(solve.timeMs / 10) * 10 + (solve.penalty === "+2" ? 2000 : 0);
}

function rank(r: Result): number {
    return r === "DNF" ? Infinity : r;
}

export function trimCount(n: number): number {
    return Math.ceil(n * 0.05);
}

export function trimmedIndexes(window: readonly Result[]): Set<number> {
    const trim = trimCount(window.length);
    const order = window.map((r, i) => ({ v: rank(r), i })).sort((a, b) => a.v - b.v || a.i - b.i);
    return new Set([...order.slice(0, trim), ...order.slice(order.length - trim)].map((o) => o.i));
}

export function average(window: readonly Result[]): Result | null {
    if (window.length < 3) return null;
    const trimmed = trimmedIndexes(window);
    const kept = window.filter((_, i) => !trimmed.has(i));
    if (kept.some((r) => r === "DNF")) return "DNF";
    const sum = (kept as number[]).reduce((a, b) => a + b, 0);
    return Math.round(sum / kept.length / 10) * 10;
}

export function averageAt(results: readonly Result[], start: number, end: number): Result | null {
    const n = end - start;
    if (start < 0 || n < 3) return null;
    if (trimCount(n) !== 1) return average(results.slice(start, end));
    let misses = 0;
    let sum = 0;
    let low = Infinity;
    let high = -Infinity;
    for (let i = start; i < end; i++) {
        const r = results[i];
        if (r === "DNF") {
            if (++misses > 1) return "DNF";
            continue;
        }
        sum += r;
        if (r < low) low = r;
        if (r > high) high = r;
    }
    return Math.round((sum - low - (misses ? 0 : high)) / (n - 2) / 10) * 10;
}

export function rollingAverage(results: readonly Result[], n: number): (Result | null)[] {
    const trim = trimCount(n);
    if (trim === 1) return results.map((_, i) => averageAt(results, i + 1 - n, i + 1));
    const sorted: number[] = [];
    const placeOf = (value: number) => {
        let low = 0;
        let high = sorted.length;
        while (low < high) {
            const middle = (low + high) >> 1;
            if (sorted[middle] < value) low = middle + 1;
            else high = middle;
        }
        return low;
    };
    return results.map((r, i) => {
        if (i >= n) sorted.splice(placeOf(rank(results[i - n])), 1);
        sorted.splice(placeOf(rank(r)), 0, rank(r));
        if (sorted.length < n) return null;
        if (sorted[n - trim - 1] === Infinity) return "DNF";
        let sum = 0;
        for (let k = trim; k < n - trim; k++) sum += sorted[k];
        return Math.round(sum / (n - 2 * trim) / 10) * 10;
    });
}

export function currentAverage(results: readonly Result[], n: number): Result | null {
    if (results.length < n) return null;
    return averageAt(results, results.length - n, results.length);
}

export function bestSingle(results: readonly Result[]): number | null {
    let best: number | null = null;
    for (const r of results) if (r !== "DNF" && (best === null || r < best)) best = r;
    return best;
}

export interface AverageWindow {
    average: number;
    previous: number | null;
    start: number;
    end: number;
}

export function bestAverage(results: readonly Result[], n: number): AverageWindow | null {
    let best: AverageWindow | null = null;
    let fastest: number | null = null;
    const values = rollingAverage(results, n);
    for (let end = n; end <= results.length; end++) {
        const value = values[end - 1];
        if (typeof value !== "number" || (fastest !== null && value >= fastest)) continue;
        best = { average: value, previous: fastest, start: end - n, end };
        fastest = value;
    }
    return best;
}

function withinShown(limit: number): number | null {
    return Math.floor(limit / 10) * 10 || null;
}

export function singleTarget(best: number | null): number | null {
    return best === null ? null : withinShown(Math.max(0, best - 1));
}

export function averageTarget(results: readonly Result[], n: number, best: number | null): number | null {
    if (best === null) return null;
    const kept = results.slice(-(n - 1));
    const beats = (time: number) => {
        const value = average([...kept, time]);
        return typeof value === "number" && value < best;
    };
    let low = 0;
    let high = best * n;
    if (!beats(low) || beats(high)) return null;
    while (high - low > 1) {
        const middle = Math.floor((low + high) / 2);
        if (beats(middle)) low = middle;
        else high = middle;
    }
    return withinShown(low);
}

export const RECORDS_AFTER = 12;
const STRAY = 0.5;

export interface Records {
    single: number | null;
    averages: string[];
}

export const NO_RECORDS: Records = { single: null, averages: [] };

export function newRecords(results: readonly Result[], bestAo5: AverageWindow | null, bestAo12: AverageWindow | null): Records {
    if (results.length <= RECORDS_AFTER) return NO_RECORDS;
    const last = results[results.length - 1];
    const before = bestSingle(results.slice(0, -1));
    const isNew = (best: AverageWindow | null) => best !== null && best.previous !== null && best.end === results.length;
    return {
        single: typeof last === "number" && before !== null && last < before && last >= before * STRAY ? before - last : null,
        averages: [isNew(bestAo5) ? "ao5" : "", isNew(bestAo12) ? "ao12" : ""].filter(Boolean),
    };
}

export function recordText({ single, averages }: Records): string {
    return [single === null ? "" : `最佳單次 −${formatMs(single)}`, averages.length ? `最佳 ${averages.join("、")}` : ""].filter(Boolean).join(" · ");
}

export interface SessionStats {
    ao5: Result | null;
    ao12: Result | null;
    ao100: Result | null;
    best: number | null;
    bestAo5: AverageWindow | null;
    bestAo12: AverageWindow | null;
    bestAo100: AverageWindow | null;
    records: Records;
    last: Result | null;
    count: number;
}

export function sessionStats(solves: readonly Solve[]): SessionStats {
    const results = solves.map(result);
    const bestAo5 = bestAverage(results, 5);
    const bestAo12 = bestAverage(results, 12);
    return {
        ao5: currentAverage(results, 5),
        ao12: currentAverage(results, 12),
        ao100: currentAverage(results, 100),
        best: bestSingle(results),
        bestAo5,
        bestAo12,
        bestAo100: bestAverage(results, 100),
        records: newRecords(results, bestAo5, bestAo12),
        last: results.at(-1) ?? null,
        count: solves.length,
    };
}

export function formatMs(ms: number): string {
    const cs = Math.floor(ms / 10);
    const minutes = Math.floor(cs / 6000);
    const seconds = Math.floor(cs / 100) % 60;
    const hundredths = String(cs % 100).padStart(2, "0");
    return minutes ? `${minutes}:${String(seconds).padStart(2, "0")}.${hundredths}` : `${seconds}.${hundredths}`;
}

export function formatDay(at: number): string {
    if (!isDated(at)) return "";
    const d = new Date(at);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatResult(r: Result | null): string {
    if (r === null) return "—";
    return r === "DNF" ? "DNF" : formatMs(r);
}

export function formatSolve(solve: Pick<Solve, "timeMs" | "penalty">): string {
    const penalty: Penalty = solve.penalty;
    if (penalty === "DNF") return "DNF";
    return penalty === "+2" ? `${formatMs(solve.timeMs + 2000)}+` : formatMs(solve.timeMs);
}
