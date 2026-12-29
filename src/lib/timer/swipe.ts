export const SLIDE_PX = 16;
export const SWIPE_PX = 48;
const STRAIGHT = 1.5;

export type Swipe = "up" | "down" | "left" | "right";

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
