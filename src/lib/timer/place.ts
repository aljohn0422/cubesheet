import { AVERAGE_SIZES, type AverageSize } from "./history";

export const SHOWS = ["newest", "fastest", "favorite", "penalty"] as const;
export type Show = (typeof SHOWS)[number];

export const RANGES = [50, 100, "all"] as const;
export type Range = (typeof RANGES)[number];

export interface Place {
    view: "list" | "chart";
    show: Show;
    range: Range;
    average: AverageSize;
    goal: number | null;
    solve: string | null;
}

export function readPlace(search: string): Place {
    const q = new URLSearchParams(search);
    const goal = Number(q.get("goal"));
    return {
        view: q.get("view") === "chart" ? "chart" : "list",
        show: SHOWS.find((s) => s === q.get("show")) ?? "newest",
        range: RANGES.find((r) => String(r) === q.get("range")) ?? "all",
        average: AVERAGE_SIZES.find((n) => String(n) === q.get("average")) ?? 12,
        goal: Number.isInteger(goal) && goal > 0 && goal < 3600 ? goal * 1000 : null,
        solve: q.get("solve") || null,
    };
}

export function placeSearch(place: Place): string {
    const q = new URLSearchParams();
    if (place.view !== "list") q.set("view", place.view);
    if (place.show !== "newest") q.set("show", place.show);
    if (place.range !== "all") q.set("range", String(place.range));
    if (place.average !== 12) q.set("average", String(place.average));
    if (place.goal !== null) q.set("goal", String(place.goal / 1000));
    if (place.solve) q.set("solve", place.solve);
    const text = q.toString();
    return text && `?${text}`;
}
