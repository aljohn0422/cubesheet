import { isTime } from "./history";
import type { Point } from "./plot";
import { averageAt, type Result } from "./stats";

const COUNT = 60;
const AVERAGE = 12;
const FEWEST = 5;
const TRIM = 0.05;
const FLATTEST = 0.1;

export interface RecentCurve {
    line: Point[];
    dots: Point[];
}

export function recentCurve(results: readonly Result[], width: number, height: number): RecentCurve | null {
    const first = Math.max(AVERAGE - 1, results.length - COUNT);
    const times = results.slice(first);
    const averages = times.map((_, i) => averageAt(results, first + i + 1 - AVERAGE, first + i + 1));
    const known = averages.filter(isTime);
    if (known.length < FEWEST) return null;

    const sorted = times.filter(isTime).toSorted((a, b) => a - b);
    const cut = Math.floor(sorted.length * TRIM);
    const low = Math.min(...known, ...sorted.slice(cut, cut + 1));
    const high = Math.max(...known, ...sorted.slice(sorted.length - 1 - cut, sorted.length - cut));
    const middle = (low + high) / 2;
    const span = Math.max(high - low, middle * FLATTEST);
    const place = (value: number, i: number): Point => ({
        x: (i / (times.length - 1)) * width,
        y: height * (0.5 - (value - middle) / span),
    });
    const points = (values: readonly (Result | null)[]) => values.flatMap((v, i) => (isTime(v) ? [place(v, i)] : []));

    return { line: points(averages), dots: points(times).filter((p) => p.y >= 0 && p.y <= height) };
}
