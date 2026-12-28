export interface Point {
    x: number;
    y: number;
}

const px = (n: number) => Math.round(n * 10) / 10;

export function linePath(points: readonly (Point | null)[]): string {
    let pen = false;
    let d = "";
    for (const p of points) {
        if (p) d += `${pen ? "L" : "M"}${px(p.x)} ${px(p.y)}`;
        pen = p !== null;
    }
    return d;
}

export function dotPath(points: readonly Point[]): string {
    return points.map((p) => `M${px(p.x)} ${px(p.y)}h0`).join("");
}

export type Pick = { index: number; pinned: boolean } | null;

const SLOP = 8;

export function scrubber(options: { find: (fraction: number) => number; get: () => Pick; set: (pick: Pick) => void }) {
    let start = { x: 0, y: 0 };
    let was: Pick = null;
    let dragging = false;
    const at = (e: PointerEvent) => {
        const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
        return options.find((e.clientX - box.left) / box.width);
    };
    return {
        onpointerdown(e: PointerEvent) {
            start = { x: e.clientX, y: e.clientY };
            dragging = false;
            was = options.get();
        },
        onpointermove(e: PointerEvent) {
            if (e.pointerType === "mouse" && !e.buttons) {
                if (!options.get()?.pinned) options.set({ index: at(e), pinned: false });
                return;
            }
            const dx = Math.abs(e.clientX - start.x);
            if (dx > SLOP && dx > Math.abs(e.clientY - start.y)) dragging = true;
            if (dragging) options.set({ index: at(e), pinned: true });
        },
        onpointerup(e: PointerEvent) {
            if (dragging || Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP) return;
            const index = at(e);
            options.set(was?.pinned && was.index === index ? null : { index, pinned: true });
        },
        onpointercancel() {
            if (dragging) options.set(was);
            dragging = false;
        },
        onpointerleave(e: PointerEvent) {
            if (e.pointerType === "mouse" && !options.get()?.pinned) options.set(null);
        },
    };
}
