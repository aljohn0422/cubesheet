import { describe, expect, it } from "vitest";
import { isCase } from "$lib/data/util";
import { zbllSubsets } from "$lib/data/zbll";
import { cardAnchor, cardHref, noteAnchor, noteHref, pointsTo } from "./links";

const sections = zbllSubsets.flatMap((subset) => subset.sections);
const names = sections.flatMap((section) => section.algorithms.filter(isCase).map((c) => c.name));

describe("links between a note and its cards", () => {
    it("opens the group of the case at its cell in the note", () => {
        expect(noteHref("Pi 70")).toBe("?set=Pi&group=Pi+6#notePi70");
        expect(cardHref("Pi 70")).toBe("#cardPi70");
    });

    it("has no link to a note for an unknown case", () => {
        expect(noteHref("Pi 700")).toBeUndefined();
    });

    it("gives every place on the page its own anchor", () => {
        const anchors = [...sections.map((s) => s.header.replace(/\s+/g, "")), ...names.flatMap((n) => [noteAnchor(n), cardAnchor(n)])];
        expect(new Set(anchors).size).toBe(anchors.length);
    });

    it("knows which case the address points to", () => {
        expect(pointsTo(cardHref("Pi 70"), cardAnchor("Pi 70"))).toBe(true);
        expect(pointsTo("#cardPi7", cardAnchor("Pi 70"))).toBe(false);
    });
});
