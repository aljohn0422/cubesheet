import { describe, expect, it } from "vitest";
import { clipFormat, clipName, clipRecord, framesPerSecond, withoutIds } from "./recording";
import type { Solve } from "./schema";

const solve = { id: "a", event: "333", scramble: "R U", timeMs: 12_340, penalty: "OK", createdAt: 5 } as Solve;

describe("clipRecord", () => {
    it("gives the start and stop in seconds of the clip", () => {
        const record = clipRecord(solve, { startedAt: 1000, solveStartAt: 3500, solveStopAt: 15_840, frames: [1010, 1043] }, "a.mp4", {});
        expect(record).toMatchObject({ video: "a.mp4", start: 2.5, stop: 14.84, frames: [0.01, 0.043] });
        expect(record.solve).toMatchObject({ scramble: "R U", timeMs: 12_340 });
    });
});

describe("framesPerSecond", () => {
    it("takes the usual gap, so a dropped frame does not count", () => {
        expect(framesPerSecond([0, 33.3, 66.6, 133.2, 166.5])).toBe(30);
    });

    it("needs two frames", () => {
        expect(framesPerSecond([1])).toBeNull();
    });
});

describe("clip files", () => {
    it("prefers mp4 and falls back to webm", () => {
        expect(clipFormat(() => true)).toContain("mp4");
        expect(clipFormat((type) => type === "video/webm")).toBe("video/webm");
        expect(clipFormat(() => false)).toBeUndefined();
    });

    it("names a clip by its local time", () => {
        expect(clipName(new Date(2027, 0, 2, 3, 4, 5).getTime())).toBe("solve-20270102-030405");
    });

    it("leaves the ids of the camera out", () => {
        expect(withoutIds({ deviceId: "x", groupId: "y", width: 1920 })).toEqual({ width: 1920 });
    });
});
