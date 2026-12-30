import { describe, expect, it } from "vitest";
import { isNextScrambleKey, solveKey } from "./keys";

const press = (key: string, code: string, more = {}) =>
    solveKey({ key, code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });

describe("solveKey", () => {
    it("maps the four actions", () => {
        expect(press("2", "Digit2")).toBe("+2");
        expect(press("2", "Numpad2")).toBe("+2");
        expect(press("d", "KeyD")).toBe("DNF");
        expect(press("Backspace", "Backspace")).toBe("delete");
        expect(press("Delete", "Delete")).toBe("delete");
        expect(press("z", "KeyZ", { ctrlKey: true })).toBe("undo");
        expect(press("z", "KeyZ", { metaKey: true })).toBe("undo");
    });

    it("works while a Chinese input method is on", () => {
        expect(press("Process", "KeyD")).toBe("DNF");
        expect(press("ㄉ", "Digit2")).toBe("+2");
    });

    it("leaves held keys and browser shortcuts alone", () => {
        expect(press("Backspace", "Backspace", { repeat: true })).toBeNull();
        expect(press("d", "KeyD", { metaKey: true })).toBeNull();
        expect(press("2", "Digit2", { ctrlKey: true })).toBeNull();
        expect(press("z", "KeyZ")).toBeNull();
        expect(press("ArrowDown", "Numpad2")).toBeNull();
        expect(press("Z", "KeyZ", { metaKey: true, shiftKey: true })).toBeNull();
    });
});

describe("isNextScrambleKey", () => {
    const next = (key: string, code: string, more = {}) =>
        isNextScrambleKey({ key, code, repeat: false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...more });

    it("is N, also while a Chinese input method is on", () => {
        expect(next("n", "KeyN")).toBe(true);
        expect(next("Process", "KeyN")).toBe(true);
        expect(next("m", "KeyM")).toBe(false);
    });

    it("leaves a held key and the browser's new window alone", () => {
        expect(next("n", "KeyN", { repeat: true })).toBe(false);
        expect(next("n", "KeyN", { ctrlKey: true })).toBe(false);
        expect(next("n", "KeyN", { metaKey: true })).toBe(false);
    });
});
