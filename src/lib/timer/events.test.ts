import { describe, expect, it } from "vitest";
import { csTimerEvent, EVENT_NAME, eventOf, hasInspection, scrambleRoom, unbroken } from "./events";
import { EVENT_ICON } from "./event-icons";
import { EVENTS } from "./schema";

describe("events", () => {
    it("has its own name, icon and room for every event", () => {
        for (const names of [EVENT_NAME, EVENT_ICON]) expect(new Set(EVENTS.map((e) => names[e])).size).toBe(EVENTS.length);
        expect(EVENTS.every((e) => scrambleRoom(e).length > 0)).toBe(true);
    });

    it("reads only events it knows", () => {
        expect(eventOf("minx")).toBe("minx");
        expect(eventOf("333mbf")).toBeNull();
        expect(eventOf(null)).toBeNull();
        expect(csTimerEvent("444wca")).toBe("444");
        expect(csTimerEvent("constructor")).toBeNull();
    });

    it("inspects everything but blindfolded solves", () => {
        expect(EVENTS.filter((e) => !hasInspection(e))).toEqual(["333bf", "444bf", "555bf"]);
    });

    it("keeps a double minus on one line", () => {
        expect(unbroken("R-- D++")).toBe("R-\u2060- D++");
    });
});
