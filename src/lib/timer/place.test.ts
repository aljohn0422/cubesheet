import { describe, expect, it } from "vitest";
import { placeSearch, readPlace, type Place } from "./place";

const START: Place = { view: "list", show: "newest", range: "all", average: null, goal: null, solve: null, day: "latest" };

describe("the place on the results page", () => {
    it("has a bare address at the start", () => {
        expect(readPlace("")).toEqual(START);
        expect(placeSearch(START)).toBe("");
    });

    it("comes back the same from its address", () => {
        const place: Place = { view: "chart", show: "penalty", range: 100, average: 5, goal: 12000, solve: "a-1", day: 20451 };
        expect(readPlace(placeSearch(place))).toEqual(place);
        expect(readPlace(placeSearch({ ...place, average: 100 })).average).toBe(100);
        expect(readPlace(placeSearch({ ...place, average: 12 })).average).toBe(12);
        expect(readPlace(placeSearch({ ...place, day: "none" })).day).toBe("none");
    });

    it("falls back to the start for values it does not know", () => {
        expect(readPlace("?view=x&show=x&range=7&average=9&goal=-3&solve=&day=x")).toEqual(START);
        expect(readPlace("?goal=1.5")).toEqual(START);
    });
});
