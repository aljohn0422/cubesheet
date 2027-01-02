import { describe, expect, it } from "vitest";
import {
    average,
    averageAt,
    averageTarget,
    bestAverage,
    bestSingle,
    currentAverage,
    formatMs,
    formatResult,
    formatSolve,
    newRecords,
    recordText,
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

    it("reports the current and the best ao100 from the 100th solve on", () => {
        const solves = [...Array.from({ length: 100 }, () => solve(10000)), ...Array.from({ length: 10 }, () => solve(20000))];
        expect(sessionStats(solves.slice(0, 99))).toMatchObject({ ao100: null, bestAo100: null });
        expect(sessionStats(solves)).toMatchObject({ ao100: 10560, bestAo100: { average: 10000, start: 0, end: 100 } });
    });

    it("has no best when every solve is DNF", () => {
        expect(bestSingle(["DNF", "DNF"])).toBeNull();
        expect(sessionStats([]).ao5).toBeNull();
    });
});

describe("shown hundredths", () => {
    it("counts a time as it is shown, so an average can be checked by hand", () => {
        const times = [10009, 10009, 10009, 10009, 10009].map((t) => result(solve(t)));
        expect(times).toEqual([10000, 10000, 10000, 10000, 10000]);
        expect(average(times)).toBe(10000);
        expect(result(solve(10009, "+2"))).toBe(12000);
    });
});

describe("averageAt", () => {
    it("agrees with average for every window", () => {
        let seed = 5;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const results: Result[] = Array.from({ length: 600 }, () => (random() < 0.12 ? "DNF" : Math.round(8000 + random() * 9000)));
        for (const n of [3, 5, 12, 50])
            for (let end = n; end <= results.length; end++) expect(averageAt(results, end - n, end)).toBe(average(results.slice(end - n, end)));
    });

    it("has nothing before the first full window", () => {
        expect(averageAt([1000, 2000, 3000], -2, 3)).toBeNull();
    });
});

describe("newRecords", () => {
    const steady: Result[] = Array.from({ length: 12 }, () => 12000);
    const records = (results: Result[]) => newRecords(results, bestAverage(results, 5), bestAverage(results, 12));

    it("stays quiet for the first twelve solves", () => {
        expect(records([...steady.slice(1), 9000])).toEqual({ single: null, averages: [] });
        expect(records([...steady, 9000])).toEqual({ single: 3000, averages: [] });
    });

    it("takes a single under half the best for a stray touch", () => {
        expect(records([...steady, 6000]).single).toBe(6000);
        expect(records([...steady, 5990]).single).toBeNull();
    });

    it("names every record the last solve broke", () => {
        const close = [...steady, 13000, 11500, 11500, 11500];
        expect(records([...close, 9000])).toEqual({ single: 2500, averages: ["ao5", "ao12"] });
        expect(records([...close, "DNF"])).toEqual({ single: null, averages: [] });
        expect(records([...steady, 12000])).toEqual({ single: null, averages: [] });
    });

    it("needs an earlier best to beat", () => {
        const missed: Result[] = Array.from({ length: 12 }, () => "DNF");
        expect(records([...missed, 9000])).toEqual({ single: null, averages: [] });
        expect(records([...missed, 9000, 9000, 9000, 9000])).toEqual({ single: null, averages: [] });
    });

    it("agrees with comparing against everything before the last solve", () => {
        let seed = 11;
        const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        const results: Result[] = Array.from({ length: 400 }, (_, i) => (random() < 0.08 ? "DNF" : 20000 - i * 20 + Math.floor(random() * 400) * 10));
        for (let end = 13; end <= results.length; end++) {
            const now = results.slice(0, end);
            const isNew = (n: number) => {
                const [average, before] = [currentAverage(now, n), bestAverage(now.slice(0, -1), n)];
                return typeof average === "number" && before !== null && average < before.average;
            };
            expect(records(now).averages).toEqual([5, 12].filter(isNew).map((n) => `ao${n}`));
        }
    });

    it("writes them in one line", () => {
        expect(recordText({ single: 420, averages: [] })).toBe("最佳單次 −0.42");
        expect(recordText({ single: 420, averages: ["ao5", "ao12"] })).toBe("最佳單次 −0.42 · 最佳 ao5、ao12");
        expect(recordText({ single: null, averages: ["ao12"] })).toBe("最佳 ao12");
        expect(recordText({ single: null, averages: [] })).toBe("");
    });
});

describe("bestAverage", () => {
    it("finds the fastest window and skips DNF averages", () => {
        const results: Result[] = ["DNF", "DNF", 12000, 11000, 10000, 13000, 12000, 20000];
        expect(bestAverage(results, 5)).toEqual({ average: 11670, previous: 12000, start: 2, end: 7 });
        expect(bestAverage(["DNF", "DNF", 1000, 1000, 1000], 5)).toBeNull();
        expect(bestAverage([1000, 2000], 5)).toBeNull();
    });
});

describe("target", () => {
    it("has nothing to beat without a best", () => {
        expect(averageTarget([10000, 11000, 12000], 5, null)).toBeNull();
        expect(singleTarget(null)).toBeNull();
    });

    it("asks for a shown time that always beats the best single", () => {
        expect(singleTarget(11870)).toBe(11860);
        expect(singleTarget(bestSingle([result(solve(11875))]))).toBe(11860);
        expect(singleTarget(5)).toBeNull();
        expect(singleTarget(0)).toBeNull();
    });

    it("is empty when any time or no time will do", () => {
        expect(averageTarget([30000, 10000, 10000, 10000, 10000], 5, 15000)).toBeNull();
        expect(averageTarget([10000, 20000, 20000, 20000, 20000], 5, 15000)).toBeNull();
        expect(averageTarget([10000, "DNF", "DNF", 10000, 10000], 5, 15000)).toBeNull();
    });

    it("is the slowest shown time that still beats the best average", () => {
        let seed = 7;
        const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        let checked = 0;
        for (let round = 0; round < 400; round++) {
            const n = round % 2 ? 5 : 12;
            const results: Result[] = Array.from({ length: n + (round % 7) }, () => (random() < 0.05 ? "DNF" : 10000 + Math.floor(random() * 400) * 10));
            const best = bestAverage(results, n)?.average ?? null;
            const target = averageTarget(results, n, best);
            if (best === null || target === null) continue;
            const next = (time: number) => average([...results.slice(-(n - 1)), time]);
            expect(next(target)).toBeLessThan(best);
            const slower = next(target + 10);
            expect(slower === "DNF" || (slower as number) >= best).toBe(true);
            checked++;
        }
        expect(checked).toBeGreaterThan(100);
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
