import { describe, expect, it } from "vitest";
import { compare, lastTurnLost } from "./cube-check";

const made = (text: string) => text.split(" ").map((move, i) => ({ move, at: i * 200 }));
const answer = (text: string, hold = "") => {
    const solution = text.split(" ");
    return { found: true, sure: true, hold, solution, times: solution.map((_, i) => i * 0.2) };
};

describe("the turns a smart cube made against those read from the video", () => {
    it("counts a half turn and two quarters as the same", () => {
        expect(compare(made("R U' U' F"), answer("R U2 F"))).toMatchObject({ steps: 3, off: 0 });
    });

    it("does not mind the order of two opposite layers", () => {
        expect(compare(made("R L' U"), answer("L' R U")).off).toBe(0);
    });

    it("reads the letters as the cube is held", () => {
        expect(compare(made("D F R"), answer("U B R", "x2")).off).toBe(0);
        expect(compare(made("B U"), answer("R U", "y")).off).toBe(0);
        expect(compare(made("F U"), answer("U B", "x")).off).toBe(0);
        expect(compare(made("U D"), answer("R L", "z")).off).toBe(0);
    });

    it("follows the cube when it is turned in between", () => {
        expect(compare(made("R U B U'"), answer("R U y R U'")).off).toBe(0);
        expect(compare(made("R U F R"), answer("R U y' R B")).off).toBe(0);
    });

    it("knows the outer layers that wide turns and slices turn", () => {
        expect(compare(made("L F R"), answer("r U R")).off).toBe(0);
        expect(compare(made("D R U"), answer("u F U")).off).toBe(0);
        expect(compare(made("U' L"), answer("d' B")).off).toBe(0);
        expect(compare(made("L R' F"), answer("M' U")).off).toBe(0);
        expect(compare(made("F' B L"), answer("S U")).off).toBe(0);
    });

    it("keeps a turn that is undone, but not a layer that only shook", () => {
        expect(compare(made("F R R' U"), answer("F U"))).toMatchObject({ off: 1, differences: [{ at: 200, made: "R R'", read: "" }] });
        const shook = [{ move: "F", at: 0 }, { move: "R", at: 200 }, { move: "R'", at: 260 }, { move: "U", at: 500 }];
        expect(compare(shook, answer("F U")).off).toBe(0);
    });

    it("tells where the two differ", () => {
        const { off, differences } = compare(made("R U F D L"), answer("R U B D L U"));
        expect(off).toBe(2);
        expect(differences).toEqual([{ at: 400, made: "F", read: "B" }, { at: 1000, made: "", read: "U" }]);
    });

    it("counts everything as missed when nothing was read", () => {
        expect(compare(made("R U F"), { found: false, sure: false })).toMatchObject({ steps: 3, off: 3 });
    });

    it("finds the one turn missing at the end of what the cube reported", () => {
        const scrambled = "LLLBURLRFUDUURUFFUDBRBFRRFLDRDLDUDDRUUBFLLBDFBFFLBDBBR";
        const undo = "F R2 B2 D F' L2 B U D2 R' B' U2 F2 U2 B2 D2 L2 F L2 F' R2";
        expect(lastTurnLost(scrambled, made(undo))).toBeNull();
        expect(lastTurnLost(scrambled, made(undo.slice(0, -3)))).toBe("R2");
        expect(lastTurnLost(scrambled, made("F R2 B2 D"))).toBeNull();
    });

    it("counts a turn made and undone at once only if the video shows it too", () => {
        const quick = made("R U U' F").map((turn, i) => ({ ...turn, at: i * 110 }));
        expect(compare(quick, answer("R F")).off).toBe(0);
        expect(compare(quick, answer("R U U' F")).off).toBe(0);
    });
});
