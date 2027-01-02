import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Clock, Eyes, usualFps, type Picture, type Thought } from "./eyes";
import { startProgram } from "./program";

const program = async () => startProgram(await WebAssembly.compile(readFileSync(new URL("./cuberec.wasm", import.meta.url))));

describe("clock", () => {
    it("numbers pictures by their time and leaves out those too close", () => {
        const clock = new Clock(10, 30);
        expect([10, 10.01, 10.034, 10.2].map((t) => clock.number(t))).toEqual([1, null, 2, 7]);
    });

    it("keeps a picture that only came early", () => {
        const clock = new Clock(0, 10);
        expect([0, 0.14, 0.23].map((t) => clock.number(t))).toEqual([1, 2, 3]);
    });

    it("measures the rate of the camera, at most 30", () => {
        expect(usualFps([0, 1, 2])).toBe(30);
        expect(usualFps([0, 1, 2, 3, 4, 5, 6].map((n) => n / 24))).toBe(24);
        expect(usualFps([0, 1, 2, 3, 4, 5, 6].map((n) => n / 60))).toBe(30);
    });
});

function cubeAt(at: number): Picture {
    const [width, height] = [457, 257];
    const pixels = new Uint8ClampedArray(width * height * 4).fill(at * 50);
    return { at, width, height, pixels };
}

describe("eyes", () => {
    it("finds the sticker the networks show and sends it with its picture's number", async () => {
        const told: Thought[] = [];
        const outline = new Float32Array(3 * 256 * 256);
        for (let y = 96; y < 160; y++) outline.fill(1, 2 * 65536 + y * 256 + 96, 2 * 65536 + y * 256 + 160);
        const maps = new Float32Array(8 * 192 * 192);
        maps[96 * 192 + 96] = 0.9;
        maps.fill(1, 3 * 192 * 192, 4 * 192 * 192);
        const networks = {
            outline: async () => outline,
            stickers: async () => maps,
            onGpu: true,
        };
        const eyes = new Eyes(await program(), networks, (thought) => told.push(thought));
        for (let n = 0; n < 60; n++) await eyes.see(cubeAt(n / 30));
        await eyes.start(2);
        for (let n = 60; n < 90; n++) await eyes.see(cubeAt(n / 30));
        eyes.stop(3, "R U", 7);
        for (let n = 90; n < 103; n++) await eyes.see(cubeAt(n / 30));
        const begun = told.findIndex((t) => t.type === "begin" && t.solve);
        expect(told[begun]).toMatchObject({
            solve: true,
            width: 457,
            height: 257,
            fps: 30,
            startsAt: 1.2,
        });
        const seen = told.slice(begun).filter((t) => t.type === "stickers");
        expect(seen.map((s) => s.number)).toEqual(seen.map((_, i) => i + 1));
        expect(seen.length).toBe(65);
        expect(seen[0].values.length).toBe(9);
        expect(seen[0].values[8]).toBeCloseTo(0.9);
        expect(seen[0].values[3]).toBeCloseTo(1);
        expect(told.find((t) => t.type === "answer")).toEqual({
            type: "answer",
            scramble: "R U",
            solve: 7,
        });
    });

    it("tells which side of the picture the cube reaches while nobody is timing", async () => {
        const outline = new Float32Array(3 * 256 * 256);
        for (let y = 0; y < 60; y++) outline.fill(1, 2 * 65536 + y * 256 + 96, 2 * 65536 + y * 256 + 160);
        const nothing = new Float32Array(3 * 256 * 256);
        let asked = 0;
        const networks = {
            outline: async () => (asked++ % 6 === 1 || asked % 6 === 3 ? nothing : outline),
            stickers: async () => new Float32Array(8 * 192 * 192),
            onGpu: true,
        };
        const edges: number[] = [];
        const eyes = new Eyes(
            await program(),
            networks,
            () => {},
            (next) => edges.push(next),
        );
        for (let n = 0; n < 4; n++) await eyes.see(cubeAt(n / 6));
        expect(edges).toEqual([1]);
    });
});
