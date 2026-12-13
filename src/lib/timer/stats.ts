import type { Penalty, Solve } from "./schema";

export type Result = number | "DNF";

export function result(solve: Pick<Solve, "timeMs" | "penalty">): Result {
    if (solve.penalty === "DNF") return "DNF";
    return solve.timeMs + (solve.penalty === "+2" ? 2000 : 0);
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

export function currentAverage(results: readonly Result[], n: number): Result | null {
    if (results.length < n) return null;
    return average(results.slice(-n));
}

export function bestSingle(results: readonly Result[]): number | null {
    let best: number | null = null;
    for (const r of results) if (r !== "DNF" && (best === null || r < best)) best = r;
    return best;
}

export interface SessionStats {
    ao5: Result | null;
    ao12: Result | null;
    best: number | null;
    count: number;
}

export function sessionStats(solves: readonly Solve[]): SessionStats {
    const results = solves.map(result);
    return {
        ao5: currentAverage(results, 5),
        ao12: currentAverage(results, 12),
        best: bestSingle(results),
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

export function formatResult(r: Result | null): string {
    if (r === null) return "—";
    return r === "DNF" ? "DNF" : formatMs(r);
}

export function formatSolve(solve: Pick<Solve, "timeMs" | "penalty">): string {
    const penalty: Penalty = solve.penalty;
    if (penalty === "DNF") return "DNF";
    return penalty === "+2" ? `${formatMs(solve.timeMs + 2000)}+` : formatMs(solve.timeMs);
}
