import { describe, expect, it } from "vitest";
import { DEFAULT_MOUNT } from "./orientation";
import { changeCube, forgetCube, parseCubes, rememberCube } from "./saved-cubes";

const MAC = "CC:A3:00:00:26:25";

describe("saved cubes", () => {
    it("adds a cube once and keeps its label and mount when it is used again", () => {
        let cubes = rememberCube([], "QY-A-2625", MAC, 1);
        cubes = rememberCube(cubes, "QY-B-1111", "CC:A3:00:00:11:11", 2);
        cubes = changeCube(cubes, "QY-A-2625", { label: "練習用", mount: DEFAULT_MOUNT });
        cubes = rememberCube(cubes, "QY-A-2625", "CC:A3:00:01:26:25", 3);
        expect(cubes.map((cube) => cube.name)).toEqual(["QY-A-2625", "QY-B-1111"]);
        expect(cubes[0]).toEqual({
            name: "QY-A-2625",
            label: "練習用",
            mac: "CC:A3:00:01:26:25",
            mount: DEFAULT_MOUNT,
            level: null,
            lastUsed: 3,
        });
        expect(forgetCube(cubes, "QY-A-2625").map((cube) => cube.name)).toEqual(["QY-B-1111"]);
    });

    it("survives storage and drops broken entries", () => {
        const cubes = rememberCube([], "QY-A-2625", MAC, 1);
        expect(parseCubes(JSON.stringify([...cubes, null, 3, { name: "x", mac: "nope" }]))).toEqual(cubes);
        expect(parseCubes("{")).toEqual([]);
        expect(parseCubes(null)).toEqual([]);
        expect(parseCubes("{}")).toEqual([]);
    });
});
