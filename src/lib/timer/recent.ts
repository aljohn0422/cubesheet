import { isTime } from "./history";
import type { Point } from "./plot";
import { averageAt, type Result } from "./stats";

const COUNT = 60;
const AVERAGE = 12;
const FEWEST = 5;
const FLATTEST = 0.1;
const SOFTNESS = 3;
const REACH = 8;

export const RECENT_SOLVES = COUNT + AVERAGE;

function soften(values: readonly (Result | null)[]): (number | null)[] {
    return values.map((value, i) => {
        if (!isTime(value)) return null;
        let sum = 0;
        let weights = 0;
        for (let j = Math.max(0, i - REACH); j <= Math.min(values.length - 1, i + REACH); j++) {
            const near = values[j];
            if (!isTime(near)) continue;
            const weight = Math.exp(-((j - i) ** 2) / (2 * SOFTNESS ** 2));
            sum += near * weight;
            weights += weight;
        }
        return sum / weights;
    });
}

export function recentCurve(results: readonly Result[], width: number, height: number): Point[] | null {
    const first = Math.max(AVERAGE - 1, results.length - COUNT);
    const averages = soften(results.slice(first).map((_, i) => averageAt(results, first + i + 1 - AVERAGE, first + i + 1)));
    const known = averages.filter((v) => v !== null);
    if (known.length < FEWEST) return null;

    const low = Math.min(...known);
    const high = Math.max(...known);
    const middle = (low + high) / 2;
    const span = Math.max(high - low, middle * FLATTEST);
    const last = averages.length - 1;
    return averages.flatMap((v, i) => (v !== null ? [{ x: (i / last) * width, y: height * (0.5 - (v - middle) / span) }] : []));
}

const px = (n: number) => Math.round(n * 10) / 10;
const at = (p: Point) => `${px(p.x)} ${px(p.y)}`;

export function smoothPath(points: readonly Point[]): string {
    if (points.length < 2) return "";
    const middles = points.slice(1).map((p, i) => ({ x: (points[i].x + p.x) / 2, y: (points[i].y + p.y) / 2 }));
    const bends = points.slice(1, -1).map((p, i) => `Q${at(p)} ${at(middles[i + 1])}`);
    return `M${at(points[0])}L${at(middles[0])}${bends.join("")}L${at(points[points.length - 1])}`;
}
