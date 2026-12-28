import { describe, expect, it } from "vitest";
import {
    average,
    averageTarget,
    bestAverage,
    bestSingle,
    currentAverage,
    formatMs,
    formatResult,
    formatSolve,
    formatTarget,
    result,
    sessionStats,
    singleTarget,
    trimCount,
    trimmedIndexes,
    type Result,
} from "./stats";
import { newSolve, type Penalty, type Solve } from "./schema";

function solve(timeMs: number, penalty: Penalty = "OK", at = 0): Solve {
    return { ...newSolve({ sessionId: "s", event: "333", scramble: "R U", timeMs }, at), penalty };
}

describe("result", () => {
    it("adds two seconds for +2 and is DNF for DNF", () => {
        expect(result(solve(12340))).toBe(12340);
        expect(result(solve(12340, "+2"))).toBe(14340);
        expect(result(solve(12340, "DNF"))).toBe("DNF");
    });
});

describe("average", () => {
    it("trims one from each end of ao5 and ao12, five of ao100", () => {
        expect(trimCount(5)).toBe(1);
        expect(trimCount(12)).toBe(1);
        expect(trimCount(100)).toBe(5);
    });

    it("drops the best and worst of five", () => {
        expect(average([10000, 12000, 11000, 30000, 9000])).toBe(11000);
    });

    it("counts one DNF as the worst and trims it", () => {
        expect(average([10000, 12000, "DNF", 11000, 9000])).toBe(11000);
    });

    it("is DNF with two DNFs in five", () => {
        expect(average(["DNF", 12000, "DNF", 11000, 9000])).toBe("DNF");
    });

    it("rounds to the nearest hundredth", () => {
        expect(average([10000, 10001, 10006, 9000, 20000])).toBe(10000);
        expect(average([10000, 10010, 10006, 9000, 20000])).toBe(10010);
    });

    it("needs enough solves", () => {
        expect(currentAverage([1000, 2000, 3000, 4000], 5)).toBeNull();
        expect(currentAverage([50000, 1000, 2000, 3000, 4000, 5000], 5)).toBe(3000);
    });

    it("marks one trimmed best and one trimmed worst even when times tie", () => {
        expect([...trimmedIndexes([10000, 10000, 10000, 10000, 10000])].sort()).toEqual([0, 4]);
        expect([...trimmedIndexes([12000, "DNF", 9000, 11000, 10000])].sort()).toEqual([1, 2]);
    });
});

describe("sessionStats", () => {
    it("reports ao5, ao12, best single and count", () => {
        const times = [14280, 15430, 15840, 14650, 13990, 14880, 15230, 15640, 13850, 13740, 15190, 14960];
        const solves = times.map((t) => solve(t));
        solves[3] = solve(14650, "DNF");
        const stats = sessionStats(solves);
        expect(stats.count).toBe(12);
        expect(stats.best).toBe(13740);
        expect(stats.ao5).toBe(Math.round((13850 + 15190 + 14960) / 3 / 10) * 10);
        expect(stats.ao12).toBe(Math.round((14280 + 15430 + 15840 + 13990 + 14880 + 15230 + 15640 + 13850 + 15190 + 14960) / 10 / 10) * 10);
    });

    it("has no best when every solve is DNF", () => {
        expect(bestSingle(["DNF", "DNF"])).toBeNull();
        expect(sessionStats([]).ao5).toBeNull();
    });
});

describe("bestAverage", () => {
    it("finds the fastest window and skips DNF averages", () => {
        const results: Result[] = ["DNF", "DNF", 12000, 11000, 10000, 13000, 12000, 20000];
        expect(bestAverage(results, 5)).toEqual({ average: 11670, start: 2, end: 7 });
        expect(bestAverage(["DNF", "DNF", 1000, 1000, 1000], 5)).toBeNull();
        expect(bestAverage([1000, 2000], 5)).toBeNull();
    });
});

describe("target", () => {
    it("counts the solves still missing", () => {
        expect(averageTarget([10000, 11000, 12000], 5, null)).toEqual({ kind: "more", count: 2 });
        expect(singleTarget(null)).toEqual({ kind: "more", count: 1 });
    });

    it("asks for a shown time that always beats the best single", () => {
        expect(singleTarget(11870)).toEqual({ kind: "within", ms: 11860 });
        expect(singleTarget(11875)).toEqual({ kind: "within", ms: 11860 });
        expect(singleTarget(5)).toEqual({ kind: "never" });
    });

    it("says when any time or no time will do", () => {
        expect(averageTarget([30000, 10000, 10000, 10000, 10000], 5, 15000)).toEqual({ kind: "any" });
        expect(averageTarget([10000, 20000, 20000, 20000, 20000], 5, 15000)).toEqual({ kind: "never" });
        expect(averageTarget([10000, "DNF", "DNF", 10000, 10000], 5, 15000)).toEqual({ kind: "never" });
        expect(averageTarget([10000, "DNF", "DNF", 10000, 10000], 5, null)).toEqual({ kind: "never" });
        expect(averageTarget(["DNF", "DNF", 10000, 10000, 10000, 10000], 5, null)).toEqual({ kind: "any" });
    });

    it("is the slowest shown time that still beats the best average", () => {
        let seed = 7;
        const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        let checked = 0;
        for (let round = 0; round < 400; round++) {
            const n = round % 2 ? 5 : 12;
            const results: Result[] = Array.from({ length: n + (round % 7) }, () => (random() < 0.05 ? "DNF" : 10000 + Math.floor(random() * 4000)));
            const best = bestAverage(results, n)?.average ?? null;
            const target = averageTarget(results, n, best);
            if (best === null || target.kind !== "within") continue;
            const next = (time: number) => average([...results.slice(-(n - 1)), time]);
            expect(next(target.ms + 9)).toBeLessThan(best);
            const slower = next(target.ms + 19);
            expect(slower === "DNF" || (slower as number) >= best).toBe(true);
            checked++;
        }
        expect(checked).toBeGreaterThan(100);
    });

    it("formats each kind", () => {
        expect([{ kind: "more", count: 2 } as const, { kind: "any" } as const, { kind: "never" } as const, { kind: "within", ms: 12050 } as const].map(formatTarget)).toEqual(["再 2 次", "都可以", "—", "12.05"]);
    });
});

describe("format", () => {
    it("truncates to hundredths and adds minutes", () => {
        expect(formatMs(0)).toBe("0.00");
        expect(formatMs(9999)).toBe("9.99");
        expect(formatMs(12345)).toBe("12.34");
        expect(formatMs(62050)).toBe("1:02.05");
        expect(formatMs(600000)).toBe("10:00.00");
    });

    it("shows penalties", () => {
        expect(formatSolve(solve(12340, "+2"))).toBe("14.34+");
        expect(formatSolve(solve(12340, "DNF"))).toBe("DNF");
        expect(formatResult(null)).toBe("—");
        expect(formatResult("DNF")).toBe("DNF");
    });
});
