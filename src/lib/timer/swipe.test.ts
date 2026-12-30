import { describe, expect, it } from "vitest";
import { slid, swipeOf } from "./swipe";

describe("slid", () => {
    it("forgives the small drift of a finger that is holding", () => {
        expect(slid(0, 0)).toBe(false);
        expect(slid(20, -20)).toBe(false);
        expect(slid(0, 32)).toBe(true);
        expect(slid(-24, 24)).toBe(true);
    });
});

describe("swipeOf", () => {
    it("names the four directions", () => {
        expect(swipeOf(0, -60)).toBe("up");
        expect(swipeOf(0, 60)).toBe("down");
        expect(swipeOf(-60, 0)).toBe("left");
        expect(swipeOf(60, 0)).toBe("right");
    });

    it("allows a slanted thumb but not a diagonal", () => {
        expect(swipeOf(60, 30)).toBe("right");
        expect(swipeOf(-30, 60)).toBe("down");
        expect(swipeOf(60, 50)).toBeNull();
        expect(swipeOf(-50, -50)).toBeNull();
    });

    it("does nothing until the finger has gone far enough", () => {
        expect(swipeOf(47, 0)).toBeNull();
        expect(swipeOf(48, 0)).toBe("right");
    });
});
