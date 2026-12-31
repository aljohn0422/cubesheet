import { AVERAGE_SIZES, type AverageSize } from "./history";

export const SHOWS = ["newest", "fastest", "favorite", "penalty"] as const;
export type Show = (typeof SHOWS)[number];

export const RANGES = [50, 100, "all"] as const;
export type Range = (typeof RANGES)[number];

export type OpenDay = "latest" | "none" | number;

export interface Place {
    view: "list" | "chart";
    show: Show;
    range: Range;
    average: AverageSize | null;
    goal: number | null;
    solve: string | null;
    day: OpenDay;
}

export function readPlace(search: string): Place {
    const q = new URLSearchParams(search);
    const goal = Number(q.get("goal"));
    const day = q.get("day");
    return {
        view: q.get("view") === "chart" ? "chart" : "list",
        show: SHOWS.find((s) => s === q.get("show")) ?? "newest",
        range: RANGES.find((r) => String(r) === q.get("range")) ?? "all",
        average: AVERAGE_SIZES.find((n) => String(n) === q.get("average")) ?? null,
        goal: Number.isInteger(goal) && goal > 0 && goal < 3600 ? goal * 1000 : null,
        solve: q.get("solve") || null,
        day: day === "none" ? "none" : day && /^\d+$/.test(day) ? Number(day) : "latest",
    };
}

export function placeSearch(place: Place): string {
    const q = new URLSearchParams();
    if (place.view !== "list") q.set("view", place.view);
    if (place.show !== "newest") q.set("show", place.show);
    if (place.range !== "all") q.set("range", String(place.range));
    if (place.average !== null) q.set("average", String(place.average));
    if (place.goal !== null) q.set("goal", String(place.goal / 1000));
    if (place.solve) q.set("solve", place.solve);
    if (place.day !== "latest") q.set("day", String(place.day));
    const text = q.toString();
    return text && `?${text}`;
}
