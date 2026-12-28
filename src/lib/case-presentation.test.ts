import { beforeAll, describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { advancedF2lSections } from "$lib/data/advanced-f2l";
import { f2lSections } from "$lib/data/cfop-f2l";
import { ollSections } from "$lib/data/cfop-oll";
import { pllSections } from "$lib/data/cfop-pll";
import type { AlgCase, AlgSection } from "$lib/data/types";
import { isCase } from "$lib/data/util";
import { zbllSubsets } from "$lib/data/zbll";
import { diagramColors, presentCase, stageStickers } from "./case-presentation";

describe("presentCase", () => {
    it("starts a table case from the state its algorithm solves, yellow up", () => {
        expect(presentCase({ alg: "(R U R') U2" }).main.setup).toBe("x2 U2' R U' R'");
    });

    it("starts every line of a case with a setup from that state", () => {
        const view = presentCase({ alg: "R U R'", alternatives: ["U R U R'"], setup: "R U' R'" });
        expect([view.main, ...view.alternatives].map((line) => line.setup)).toEqual(["x2 R U' R'", "x2 R U' R'"]);
    });

    it("hides the last layer for F2L but not its centre, shows only its yellow for OLL, and shows all for the rest", () => {
        const count = (stickers: string) => stickers.split("X").length - 1;
        expect(count(stageStickers("f2l"))).toBe(20);
        expect(count(stageStickers("oll"))).toBe(12);
        expect(stageStickers("f2l").slice(27, 36)).toBe("XXXXDXXXX");
        expect(stageStickers("oll").slice(27, 36)).toBe("DDDDDDDDD");
        expect(count(stageStickers("ll"))).toBe(0);
    });

    it("fades an F2L slot only when its corner and edge are both solved", () => {
        const front = (alg: string) => diagramColors(presentCase({ alg }).main.setup, "f2l").slice(18, 27);
        expect(front("U (R U' R')")).toBe("XXUbbXbbX");
        expect(front("(R U R' U') (R U R' U') (R U R' U') (R U R' U') (R U R' U') (R U R' U')")).toBe("XXXbbbbbb");
        expect(front("R U' R' d R' U2 R U2 R' U R y").slice(3)).toBe("bbRbbB");
    });

    it("counts moves without rotations or brackets", () => {
        const view = presentCase({ alg: "y' (R' U' R) y", alternatives: ["U (R U' R')", "r U R' U'"] });
        expect(view.main).toMatchObject({ alg: "y' (R' U' R) y", moves: 3 });
        expect(view.alternatives.map((line) => line.moves)).toEqual([4, 4]);
    });

    it("shows and plays the display form", () => {
        const view = presentCase({ alg: "F R U2 R' F'", algDisplay: "F (R U U R') F'" });
        expect(view.main.alg).toBe("F (R U U R') F'");
        expect(view.main.moves).toBe(6);
    });
});

const zbllSections = zbllSubsets.flatMap((subset) => subset.sections);
const TABLES: { title: string; sections: AlgSection[]; stage?: string }[] = [
    { title: "F2L", sections: f2lSections, stage: "f2l" },
    { title: "OLL", sections: ollSections },
    { title: "PLL", sections: pllSections },
    { title: "進階 F2L", sections: advancedF2lSections, stage: "f2l" },
    { title: "ZBLL", sections: zbllSections },
];
const CASES = TABLES.flatMap(({ title, sections, stage }) =>
    sections.flatMap((section) =>
        section.algorithms
            .filter(isCase)
            .map((c): [string, AlgCase, string] => [`${title} ${section.header} ${c.name}`, c, stage ?? section.stage ?? ""]),
    ),
);

const AUF = ["", "U", "U'", "U2"];
const ORIENTATIONS = ["", "x", "x2", "x'", "z", "z'"].flatMap((tilt) => ["", "y", "y2", "y'"].map((turn) => `${tilt} ${turn}`));
const AFTER = ORIENTATIONS.flatMap((rotation) => AUF.map((auf) => `${auf} ${rotation}`));
const BOTTOM_EDGES = [0, 1, 2, 3, 8, 9, 10, 11];
const BOTTOM_CORNERS = [0, 1, 2, 3];
const TOP_EDGES = [4, 5, 6, 7];
const TOP_CORNERS = [4, 5, 6, 7];

let kpuzzle: KPuzzle;

beforeAll(async () => {
    kpuzzle = await cube3x3x3.kpuzzle();
});

const stateAfter = (alg: string) => kpuzzle.defaultPattern().applyAlg(alg);

function samePieces(pattern: KPattern, reference: KPattern, orbit: "EDGES" | "CORNERS", pieces: number[]) {
    const got = pattern.patternData[orbit];
    const want = reference.patternData[orbit];
    return pieces.every((piece) => {
        const at = want.pieces.indexOf(piece);
        return got.pieces[at] === piece && got.orientation[at] === want.orientation[at];
    });
}

function sameOrientation(pattern: KPattern, reference: KPattern, orbit: "EDGES" | "CORNERS", pieces: number[]) {
    const got = pattern.patternData[orbit];
    const want = reference.patternData[orbit];
    return pieces.every((piece) => {
        const at = want.pieces.indexOf(piece);
        return got.orientation[at] === want.orientation[at];
    });
}

function solvedFor(stage: string, pattern: KPattern) {
    return AFTER.some((after) => {
        const reference = kpuzzle.defaultPattern().applyAlg(`x2 ${after}`);
        if (stage !== "f2l" && stage !== "oll") return pattern.isIdentical(reference);
        const centres = pattern.patternData.CENTERS.pieces.join() === reference.patternData.CENTERS.pieces.join();
        const f2l =
            centres &&
            samePieces(pattern, reference, "EDGES", BOTTOM_EDGES) &&
            samePieces(pattern, reference, "CORNERS", BOTTOM_CORNERS);
        if (stage === "f2l") return f2l;
        return f2l && sameOrientation(pattern, reference, "EDGES", TOP_EDGES) && sameOrientation(pattern, reference, "CORNERS", TOP_CORNERS);
    });
}

describe("every case in every alg set", () => {
    it.each(CASES)("%s: starts from the state its algorithm or its setup gives", (_, c) => {
        const { main } = presentCase(c);
        const expected = c.setup ? stateAfter(`x2 ${c.setup}`) : stateAfter("x2").applyAlg(new Alg(c.alg).invert());
        expect(stateAfter(main.setup).isIdentical(expected)).toBe(true);
    });

    it.each(CASES)("%s: the main line solves it", (_, c, stage) => {
        const { main } = presentCase(c);
        expect(solvedFor(stage, stateAfter(main.setup).applyAlg(main.alg))).toBe(true);
    });

    it.each(CASES.filter(([, c]) => c.alternatives?.length))(
        "%s: every alternative solves the same case, after at most a U turn",
        (_, c, stage) => {
            const { main, alternatives } = presentCase(c);
            for (const line of alternatives) {
                const solves = AUF.some((auf) => solvedFor(stage, stateAfter(main.setup).applyAlg(`${auf} ${line.alg}`)));
                expect(solves, line.alg).toBe(true);
                expect(solvedFor(stage, stateAfter(line.setup).applyAlg(line.alg)), line.alg).toBe(true);
            }
        },
    );
});
