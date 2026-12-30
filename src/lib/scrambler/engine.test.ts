import { puzzles } from "cubing/puzzles";
import { beforeAll, describe, expect, it } from "vitest";
import { scrambleEvent } from "$lib/timer/scramble-event";
import { startEngine, type OwnEvent } from "./engine";
import program from "./scrambler.wasm?url&inline";

let scramble: (event: OwnEvent) => string;

beforeAll(async () => {
    const bytes = await (await fetch(program)).arrayBuffer();
    scramble = await startEngine(await WebAssembly.compile(bytes));
});

const many = (event: OwnEvent, count: number) => Array.from({ length: count }, () => scramble(event));
const FACE_TURN = /^[URFDLB][2']?$/;
const WIDE_TURN = /^[URF]w[2']?$/;
const WHOLE_CUBE = /( [xz][2']?)?( y[2']?)?$/;

describe("the scrambler built from Rust", { timeout: 30_000 }, () => {
    it("writes 3x3x3 scrambles with face turns only", () => {
        const made = [...many("333", 10), ...many("333oh", 10)];
        expect(new Set(made).size).toBe(20);
        for (const text of made) {
            const turns = text.split(" ");
            expect(turns.every((t) => FACE_TURN.test(t))).toBe(true);
            expect(turns.length).toBeLessThanOrEqual(21);
            expect(scrambleEvent(text)).toBe("333");
        }
    });

    it("ends some blindfolded scrambles with turns of the whole cube", () => {
        const endings = many("333bf", 60).map((text) => text.split(" ").filter((t) => WIDE_TURN.test(t)));
        expect(endings.every((wide) => wide.length <= 2)).toBe(true);
        expect(new Set(endings.map((wide) => wide.join(" "))).size).toBeGreaterThan(8);
    });

    it("writes 4x4x4 scrambles that cubing.js can play", async () => {
        const cube = await puzzles["4x4x4"].kpuzzle();
        const plain = many("444", 4);
        const blind = many("444bf", 4);
        const made = [...plain, ...blind];
        const states = made.map((text) => JSON.stringify(cube.algToTransformation(text).transformationData));
        expect(new Set(states).size).toBe(8);
        for (const text of made) {
            const turns = text.replace(WHOLE_CUBE, "").split(" ");
            expect(turns.every((t) => FACE_TURN.test(t) || WIDE_TURN.test(t))).toBe(true);
            expect(turns.length).toBeLessThanOrEqual(58);
        }
        expect(plain.every((text) => !/[xyz]/.test(text) && ["444", "555"].includes(scrambleEvent(text) ?? ""))).toBe(true);
        expect(blind.filter((text) => /[xyz]/.test(text)).every((text) => scrambleEvent(text) === "444bf")).toBe(true);
    });
});
