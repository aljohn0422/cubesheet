export const SLIDE_PX = 32;
export const SWIPE_PX = 48;
const STRAIGHT = 1.5;

export const SWIPES = ["up", "down", "left", "right"] as const;
export type Swipe = (typeof SWIPES)[number];

export const SWIPE_ACTIONS = ["none", "scramble", "delete", "results", "+2", "DNF"] as const;
export type SwipeAction = (typeof SWIPE_ACTIONS)[number];
export type SwipeMap = Record<Swipe, SwipeAction>;

export const DEFAULT_SWIPES: SwipeMap = { up: "results", down: "none", left: "delete", right: "scramble" };

export function parseSwipes(raw: unknown): SwipeMap {
    const saved = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
    const read = (way: Swipe) => SWIPE_ACTIONS.find((action) => action === saved[way]) ?? DEFAULT_SWIPES[way];
    return { up: read("up"), down: read("down"), left: read("left"), right: read("right") };
}

export function slid(dx: number, dy: number): boolean {
    return Math.hypot(dx, dy) >= SLIDE_PX;
}

export function swipeOf(dx: number, dy: number): Swipe | null {
    const across = Math.abs(dx);
    const along = Math.abs(dy);
    if (Math.max(across, along) < SWIPE_PX) return null;
    if (across >= along * STRAIGHT) return dx < 0 ? "left" : "right";
    if (along >= across * STRAIGHT) return dy < 0 ? "up" : "down";
    return null;
}
