import { describe, expect, it } from "vitest";
import { presentCase } from "$lib/case-presentation";
import { zbllNotes } from "$lib/data/zbll-notes";
import { findCards } from "./catalog";
import { addCards, EMPTY, parseSaved, removeCards, shuffled, writeSaved, type CardRef, type Saved } from "./deck";

const card = (name: string, alg = "R U R'", set: CardRef["set"] = "oll"): CardRef => ({ set, name, alg });

describe("cards in a deck", () => {
    it("holds each case once, with the formula added last", () => {
        const cards = addCards([card("OLL27"), card("OLL26")], [card("OLL27", "L U L'"), card("OLL27", "R", "pll")]);
        expect(cards).toEqual([card("OLL27", "L U L'"), card("OLL26"), card("OLL27", "R", "pll")]);
        expect(removeCards(cards, [card("OLL27")])).toEqual([card("OLL26"), card("OLL27", "R", "pll")]);
    });

    it("shuffles without losing or changing the given list", () => {
        const items = [1, 2, 3, 4, 5];
        const mixed = shuffled(items, () => 0);
        expect(mixed).not.toEqual(items);
        expect([...mixed].sort()).toEqual(items);
        expect(items).toEqual([1, 2, 3, 4, 5]);
    });
});

describe("saved decks", () => {
    const saved: Saved = { basket: [card("OLL27")], decks: [{ id: "a", name: "二段 OLL", cards: [card("OLL26")], createdAt: 5 }] };

    it("survive storage", () => {
        expect(parseSaved(writeSaved(saved))).toEqual(saved);
    });

    it("drop what is broken and keep the rest", () => {
        const text = JSON.stringify({
            basket: [card("OLL27"), null, { set: "nope", name: "x", alg: "R" }, { set: "oll", name: "y" }],
            decks: [null, { id: "b" }, saved.decks[0]],
        });
        expect(parseSaved(text)).toEqual(saved);
        for (const broken of [null, "{", "null", "[]", "3"]) expect(parseSaved(broken)).toEqual(EMPTY);
    });
});

describe("the catalogue", () => {
    it("shows the case with the chosen formula, and skips a case that is gone", () => {
        const [found, ...rest] = findCards([card("Sune 1", "(R U R' U R U2 R') R' U R", "advanced-f2l"), card("OLL99")]);
        expect(rest).toEqual([]);
        expect(found.stage).toBe("f2l");
        expect(found.line.alg).toBe("(R U R' U R U2 R') R' U R");
    });

    it("shows every case of a ZBLL note the way the note does", () => {
        const cells = Object.values(zbllNotes).flatMap((note) => note.rows.flatMap((row) => row.cases));
        expect(cells.length).toBeGreaterThan(30);
        for (const cell of cells) {
            const line = presentCase(cell).main;
            expect(findCards([{ set: "zbll", name: cell.name, alg: line.alg }])[0].line).toEqual(line);
        }
    });

    it("draws the case of a formula that is no longer on the site from the formula", () => {
        const [found] = findCards([card("U 1", "R U R' U R U2 R'", "zbll")]);
        expect(found.line).toEqual(presentCase({ alg: "R U R' U R U2 R'" }).main);
    });
});
