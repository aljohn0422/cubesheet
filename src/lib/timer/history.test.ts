import { describe, expect, it } from "vitest";
import {
    arrange,
    averageText,
    averageView,
    axisLabel,
    bestRow,
    clockLabel,
    averageTrend,
    countToday,
    dateLabel,
    dayLabel,
    deviation,
    goals,
    histogram,
    history,
    mean,
    pastRecords,
    periodLabel,
    periods,
    practiceDays,
    shareUnder,
    shortDate,
    signedSeconds,
    ticks,
    warmUp,
} from "./history";
import { newSolve, type Solve } from "./schema";
import { average, rollingAverage, type Result } from "./stats";

const at = (month: number, day: number, hour = 12, year = 2026) => new Date(year, month - 1, day, hour).getTime();

function solve(timeMs: number, when: number, extra: Partial<Solve> = {}): Solve {
    return { ...newSolve({ sessionId: "s", event: "333", scramble: "R", timeMs }, when), ...extra };
}

describe("history", () => {
    it("gives every solve its number and the averages that end on it", () => {
        const rows = history([10, 11, 12, 13, 14, 9].map((s, i) => solve(s * 1000, at(1, 1) + i)));
        expect(rows.map((r) => r.number)).toEqual([1, 2, 3, 4, 5, 6]);
        expect(rows.map((r) => r.ao5)).toEqual([null, null, null, null, 12000, 12000]);
        expect(rows.every((r) => r.ao12 === null)).toBe(true);
    });

    it("keeps a DNF average as DNF", () => {
        expect(rollingAverage(["DNF", "DNF", 1000, 1000, 1000, 1000], 5).slice(4)).toEqual(["DNF", 1000]);
    });
});

describe("ao100", () => {
    it("is the same rolled along as worked out from each hundred alone", () => {
        const results: Result[] = Array.from({ length: 260 }, (_, i) => (i % 23 === 0 || (i > 120 && i < 126) ? "DNF" : 9000 + ((i * 7919) % 6000)));
        const rolled = rollingAverage(results, 100);
        expect(rolled).toEqual(results.map((_, i) => (i < 99 ? null : average(results.slice(i - 99, i + 1)))));
        expect(rolled.slice(99)).toContain("DNF");
        expect(rolled.slice(99).some((r) => typeof r === "number")).toBe(true);
    });
});

describe("averageView", () => {
    const rows = history([10, 11, 12, 13, 14, 20, 21].map((s, i) => solve(s * 1000, at(1, 1) + i, { id: `s${i}`, scramble: `R${i}` })));

    it("finds the solves behind the best, the current and any other average", () => {
        const best = averageView(rows, { n: 5, at: "best" })!;
        expect([best.title, best.value]).toEqual(["最佳 ao5", 12000]);
        expect(best.made.map((m) => [m.row.solve.id, m.trimmed])).toEqual([["s0", true], ["s1", false], ["s2", false], ["s3", false], ["s4", true]]);
        expect(averageView(rows, { n: 5, at: "now" })!.made[0].row.solve.id).toBe("s2");
        expect(averageView(rows, { n: 5, at: { id: "s5" } })!.title).toBe("ao5");
    });

    it("is nothing without enough solves, a finished best or the solve itself", () => {
        expect(averageView(rows, { n: 12, at: "now" })).toBeNull();
        expect(averageView(rows, { n: 5, at: { id: "s3" } })).toBeNull();
        expect(averageView(rows, { n: 5, at: { id: "gone" } })).toBeNull();
        const missed = history([1, 2, 3, 4, 5].map((s, i) => solve(s * 1000, at(1, 1) + i, { penalty: "DNF" })));
        expect(averageView(missed, { n: 5, at: "best" })).toBeNull();
        expect(averageView(missed, { n: 5, at: "now" })!.value).toBe("DNF");
    });

    it("copies as text with the trimmed ones in parentheses", () => {
        const text = averageText(averageView(rows, { n: 5, at: "best" })!);
        expect(text.split("\n")).toEqual(["ao5: 12.00", "2026/1/1", "", "1. (10.00)   R0", "2. 11.00   R1", "3. 12.00   R2", "4. 13.00   R3", "5. (14.00)   R4"]);
    });

    it("keeps the first of two equal bests", () => {
        const same = history([5, 4, 4].map((s, i) => solve(s * 1000, at(1, 1) + i)));
        expect(bestRow(same, (r) => r.result)?.number).toBe(2);
    });
});

describe("arrange", () => {
    const rows = history([
        solve(12000, at(1, 1), { id: "a" }),
        solve(10000, at(1, 2), { id: "b", penalty: "+2" }),
        solve(9000, at(1, 3), { id: "c", penalty: "DNF" }),
        solve(11000, at(1, 4), { id: "d", favorite: true }),
    ]);
    const ids = (list: typeof rows) => list.map((r) => r.solve.id).join("");

    it("puts the newest first and leaves its input alone", () => {
        expect(ids(arrange(rows, "all", "newest"))).toBe("dcba");
        expect(ids(rows)).toBe("abcd");
    });

    it("sorts by result, equal times newest first, DNF last", () => {
        expect(ids(arrange(rows, "all", "fastest"))).toBe("dbac");
    });

    it("filters favourites and penalties", () => {
        expect(ids(arrange(rows, "favorite", "newest"))).toBe("d");
        expect(ids(arrange(rows, "penalty", "newest"))).toBe("cb");
    });

    it("holds the open solve in place while it is edited", () => {
        expect(ids(arrange(rows, "penalty", "newest", { id: "a", result: 12000 }))).toBe("cba");
        expect(ids(arrange(rows, "all", "fastest", { id: "c", result: 9000 }))).toBe("cdba");
    });
});

describe("dates", () => {
    const now = at(3, 2, 9);

    it("starts a day of practice at four in the morning", () => {
        expect(dayLabel(at(3, 2, 4), now)).toBe("今天");
        expect(dayLabel(at(3, 2, 3), now)).toBe("昨天");
        expect(dayLabel(at(3, 1, 23), now)).toBe("昨天");
        expect(dayLabel(at(3, 1, 23), at(3, 2, 1))).toBe("今天");
        expect(dayLabel(at(3, 1, 3), now)).toBe("2/28");
    });

    it("has no date for solves imported without one", () => {
        expect([dayLabel(5, now), dateLabel(5, now), shortDate(5, now), clockLabel(5)]).toEqual(["—", "—", "—", ""]);
    });

    it("adds the year only for other years", () => {
        expect(dateLabel(at(12, 31, 12, 2025), now)).toBe("2025 年 12 月 31 日");
        expect(shortDate(at(12, 31, 12, 2025), now)).toBe("2025/12/31");
        expect(shortDate(at(1, 5), now)).toBe("1/5");
    });

    it("pads the minutes", () => {
        expect(clockLabel(new Date(2026, 0, 1, 9, 5).getTime())).toBe("9:05");
    });

    it("sums each day of practice, newest first, DNFs in the count only", () => {
        const rows = history([
            solve(8000, 1),
            solve(9000, at(3, 1, 23)),
            solve(11000, at(3, 2, 1)),
            solve(1000, at(3, 2, 5), { penalty: "DNF" }),
            solve(12000, at(3, 2, 6)),
            solve(1000, at(3, 4), { penalty: "DNF" }),
        ]);
        expect(practiceDays(rows, now).map((d) => [d.title, d.mean, d.best, d.finished, d.rows.map((r) => r.number)])).toEqual([
            ["3/4", null, null, 0, [6]],
            ["今天", 12000, 12000, 1, [5, 4]],
            ["昨天", 10000, 9000, 2, [3, 2]],
            ["—", 8000, 8000, 1, [1]],
        ]);
    });
});

describe("pastRecords", () => {
    const early = Array.from({ length: 12 }, (_, i) => solve(20000 - i * 100, at(1, 1) + i));

    it("lists one record a day, after the first twelve solves", () => {
        const rows = history([...early, solve(18000, at(1, 2)), solve(17000, at(1, 2, 13)), solve(17500, at(1, 3)), solve(16500, at(1, 4))]);
        expect(pastRecords(rows, 1).map((p) => [p.value, p.gain])).toEqual([[16500, 500], [17000, null]]);
        expect(pastRecords(rows, 5)[0].value).toBe(bestRow(rows, (r) => r.ao5)?.ao5);
    });

    it("always has the standing record", () => {
        expect(pastRecords(history(early), 1)).toMatchObject([{ value: 18900, gain: null }]);
        expect(pastRecords(history(early), 100)).toEqual([]);
    });
});

describe("averageTrend", () => {
    const run = (count: number) => history(Array.from({ length: count }, (_, i) => solve(30000 - i * 10, at(1, 1) + i)));

    it("uses ao5, then ao12, then ao100 from 200 solves", () => {
        expect(averageTrend(run(4))).toBeNull();
        expect([5, 12, 199, 200].map((n) => averageTrend(run(n))?.n)).toEqual([5, 12, 12, 100]);
        expect(averageTrend(run(200))?.line).toHaveLength(101);
    });

    it("starts at the first average that is a time", () => {
        const times = [1, 2, 3, 4, 5, 6, 7].map((s, i) => solve(s * 1000, at(1, 1 + i), { penalty: i < 2 ? "DNF" : "OK" }));
        expect(averageTrend(history(times))).toMatchObject({ n: 5, value: 5000, line: ["DNF", 5000, 5000], first: { at: at(1, 6), value: 5000 } });
    });
});

describe("countToday", () => {
    it("counts from four in the morning, DNFs too, and leaves out solves without a date", () => {
        const rows = history([solve(1000, 1), solve(1000, at(3, 2, 3)), solve(1000, at(3, 2, 5)), solve(1000, at(3, 2, 6), { penalty: "DNF" })]);
        expect(countToday(rows, at(3, 2, 20))).toBe(2);
        expect(countToday(rows, at(3, 3, 20))).toBe(0);
    });
});

describe("periods", () => {
    it("counts a whole first day even when the range starts inside it", () => {
        const rows = history([solve(10000, at(1, 1)), solve(12000, at(1, 1, 13)), solve(20000, at(1, 3))]);
        const { unit, list } = periods(rows, 1, 100);
        expect(unit).toBe("day");
        expect(list.map((p) => [p.count, p.mean])).toEqual([[2, 11000], [1, 20000]]);
        expect(list[1].slot - list[0].slot).toBe(2);
        expect(periodLabel(list[0].start, unit, at(1, 3))).toBe("1 月 1 日");
    });

    it("moves to weeks from Monday, then to months, when days do not fit", () => {
        const rows = history([solve(10000, at(1, 4)), solve(12000, at(1, 5)), solve(14000, at(1, 11)), solve(9000, at(4, 1))]);
        const weeks = periods(rows, 0, 20);
        expect(weeks.unit).toBe("week");
        expect(weeks.list.map((p) => p.count)).toEqual([1, 2, 1]);
        expect(periodLabel(weeks.list[1].start, "week", at(4, 1))).toBe("1 月 5 日那週");
        const months = periods(rows, 0, 5);
        expect(months.unit).toBe("month");
        expect(months.list.map((p) => periodLabel(p.start, "month"))).toEqual(["2026 年 1 月", "2026 年 4 月"]);
    });

    it("leaves DNFs out of the mean but not out of the count", () => {
        const rows = history([solve(10000, at(1, 1)), solve(1, at(1, 1), { penalty: "DNF" })]);
        expect(periods(rows, 0, 9).list[0]).toMatchObject({ count: 2, mean: 10000 });
        expect(mean(["DNF"])).toBeNull();
        expect(periods([], 0, 9).list).toEqual([]);
        expect(periods(history([solve(9000, 1), solve(10000, at(1, 1))]), 0, 9).list).toHaveLength(1);
        expect(periods(history([solve(9000, 1)]), 0, 9).list).toEqual([]);
    });
});

describe("chart scales", () => {
    it("picks round ticks", () => {
        expect(ticks(11200, 22600, 5)).toEqual([15000, 20000]);
        expect(ticks(12000, 12900, 5)).toEqual([12000, 12500]);
    });

    it("labels seconds and minutes", () => {
        expect([500, 12500, 60000, 65000, 725000].map(axisLabel)).toEqual(["0.5", "12.5", "1:00", "1:05", "12:05"]);
    });

    it("bins every time once", () => {
        const { step, bins } = histogram([9999, 10000, 10999, 13500], 11);
        expect(step).toBe(1000);
        expect(bins).toEqual([
            { from: 9000, count: 1 },
            { from: 10000, count: 2 },
            { from: 11000, count: 0 },
            { from: 12000, count: 0 },
            { from: 13000, count: 1 },
        ]);
        expect(histogram([1000, 24 * 3600 * 1000], 11).bins.length).toBeLessThanOrEqual(12);
        expect(histogram([], 11).bins).toEqual([]);
    });

    it("uses the sample standard deviation", () => {
        expect(deviation([1000, 3000])).toBeCloseTo(1414.2, 1);
        expect(deviation([1000])).toBeNull();
    });
});

describe("practice", () => {
    it("rolls the share under a goal over 100 solves, a DNF counting as a miss", () => {
        const rows = history(Array.from({ length: 150 }, (_, i) => solve(i < 100 ? 20000 : 10000, at(1, 1) + i, i === 149 ? { penalty: "DNF" } : {})));
        const share = shareUnder(rows, 15000);
        expect(share).toHaveLength(51);
        expect([share[0], share[49], share[50]].map((p) => p.percent)).toEqual([0, 49, 49]);
        expect(share[50].row.number).toBe(150);
        expect(shareUnder(rows, 10000).at(-1)?.percent).toBe(0);
        expect(shareUnder(rows.slice(0, 99), 15000)).toEqual([]);
    });

    it("offers whole seconds around the recent median, 5 s apart for slow solves", () => {
        const of = (ms: number) => goals(history([solve(ms, at(1, 1))]));
        expect(of(14620)).toEqual({ usual: 14000, choices: [12000, 13000, 14000, 15000, 16000] });
        expect(of(67000).choices).toEqual([55000, 60000, 65000, 70000, 75000]);
        expect(of(900)).toEqual({ usual: 1000, choices: [1000, 2000, 3000] });
        expect(goals([]).usual).toBe(1000);
    });

    it("compares each five solves with their own sitting", () => {
        const minute = 60 * 1000;
        const sitting = (start: number, base: number, count: number) => Array.from({ length: count }, (_, i) => solve(base + (i < 5 ? 1000 : 0), start + i * minute));
        const rows = history([...sitting(at(1, 1), 10000, 25), ...sitting(at(1, 1, 14), 20000, 30), ...sitting(at(1, 2), 5000, 24)]);
        expect(warmUp(rows)).toEqual({ sittings: 2, offsets: [1000, 0, 0, 0, 0] });
        expect(warmUp([])).toEqual({ sittings: 0, offsets: [0, 0, 0, 0, 0] });
        expect([840, -360, 20].map(signedSeconds)).toEqual(["+0.8", "−0.4", "0.0"]);
    });
});
