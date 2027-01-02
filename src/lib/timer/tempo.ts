import type { Point } from "./plot";

const SPREAD = 0.28;
const REACH = 4;

export function speedAt(times: readonly number[], t: number): number {
    const sum = times.reduce((all, at) => {
        const away = (at - t) / SPREAD;
        return Math.abs(away) > REACH ? all : all + Math.exp((-away * away) / 2);
    }, 0);
    return sum / (SPREAD * Math.sqrt(2 * Math.PI));
}

export function speedCurve(times: readonly number[], seconds: number, steps: number): { t: number; speed: number }[] {
    return Array.from({ length: steps + 1 }, (_, i) => {
        const t = (i / steps) * seconds;
        return { t, speed: speedAt(times, t) };
    });
}

export function nearest(times: readonly number[], t: number): number {
    return times.reduce((best, at, i) => (Math.abs(at - t) < Math.abs(times[best] - t) ? i : best), 0);
}

export function areaPath(points: readonly Point[], base: number): string {
    if (!points.length) return "";
    const over = points.map((p) => `L${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
    return `M${points[0].x.toFixed(1)} ${base}${over}L${points[points.length - 1].x.toFixed(1)} ${base}Z`;
}
