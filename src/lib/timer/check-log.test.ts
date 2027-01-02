import { expect, it } from "vitest";
import { grouped, type CheckRow } from "./check-log";

const row = (size: string, angle: string, off: number): CheckRow => ({ at: 0, version: "1", camera: "", size, angle, found: true, steps: 50, off });

it("counts the solves that are right for each size and angle, the newest first", () => {
    const groups = grouped([row("1920 × 1080", "正面", 0), row("1920 × 1080", "正面", 5), row("1280 × 720", "上方", 0)]);
    expect(groups).toEqual([
        { version: "1", size: "1280 × 720", angle: "上方", right: 1, solves: 1, steps: 50, off: 0 },
        { version: "1", size: "1920 × 1080", angle: "正面", right: 1, solves: 2, steps: 100, off: 5 },
    ]);
});
