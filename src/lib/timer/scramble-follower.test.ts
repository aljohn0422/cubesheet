import { beforeEach, describe, expect, it, vi } from "vitest";
import { SOLVED } from "$lib/cube/faces";
import { smartCube } from "$lib/smart-cube/session.svelte";
import { ScrambleFollower } from "./scramble-follower.svelte";

const MIXED = "mixed";
const SCRAMBLE = "R U2 F' D L B2";

function following(scramble = SCRAMBLE) {
    const follower = new ScrambleFollower();
    follower.follow(scramble);
    return follower;
}

const states = (follower: ScrambleFollower) => follower.marks?.turns.map(({ state, undo }) => undo ?? state);

describe("scramble marks", () => {
    beforeEach(() => {
        const values = new Map<string, string>();
        vi.stubGlobal("localStorage", {
            getItem: (k: string) => values.get(k) ?? null,
            setItem: (k: string, v: string) => void values.set(k, v),
        });
        smartCube.status = "connected";
        smartCube.facelets = SOLVED;
    });

    it("marks turns as they are made, and a wrong one with its way back", () => {
        const follower = following();
        expect(follower.marks).toMatchObject({ at: 0 });
        expect(new Set(states(follower))).toEqual(new Set([""]));
        follower.turned(["R"], SOLVED, MIXED);
        follower.turned(["U"], MIXED, MIXED);
        expect(states(follower)).toEqual(["done", "half", "", "", "", ""]);
        follower.turned(["L"], MIXED, MIXED);
        expect(states(follower)).toEqual(["done", "L'", "", "", "", ""]);
        follower.turned(["L'", "U", "F"], MIXED, MIXED);
        expect(states(follower)).toEqual(["done", "done", "F'", "", "", ""]);
        follower.turned(["F'", "F'", "D", "L", "B", "B"], MIXED, MIXED);
        expect(new Set(states(follower))).toEqual(new Set(["done"]));
        expect(follower.marks).toMatchObject({ at: -1 });
    });

    it("clears the marks once the cube is solved, and without a cube", () => {
        const follower = following();
        follower.turned(["R"], SOLVED, MIXED);
        follower.turned(["R'"], MIXED, SOLVED);
        expect(new Set(states(follower))).toEqual(new Set([""]));
        follower.turned(["R"], SOLVED, MIXED);
        smartCube.status = "idle";
        expect(follower.marks).toBeNull();
    });

    it("shows nothing for a cube that is turned without the scramble", () => {
        const follower = following();
        follower.turned(["L", "D", "L", "D", "L", "D"], SOLVED, MIXED);
        expect(follower.marks).toBeNull();
        const unsolved = following();
        smartCube.facelets = MIXED;
        expect(unsolved.marks).toBeNull();
        unsolved.turned(["L"], MIXED, MIXED);
        expect(unsolved.marks).toBeNull();
    });

    it("remembers the hold of the last finished scramble", () => {
        following("R U F").turned(["U", "F", "R"], SOLVED, MIXED);
        const next = following("R U F");
        next.turned(["U"], SOLVED, MIXED);
        expect(states(next)).toEqual(["done", "", ""]);
        next.turned(["R"], MIXED, MIXED);
        expect(states(next)).toEqual(["done", "F'", ""]);
    });
});
