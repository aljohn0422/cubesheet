import { beforeAll, describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import type { KPattern, KPuzzle } from "cubing/kpuzzle";
import { cube3x3x3 } from "cubing/puzzles";
import { F2L_VIEW } from "$lib/components/cube/presets";
import { advancedF2lSections } from "$lib/data/advanced-f2l";
import { f2lSections } from "$lib/data/cfop-f2l";
import { ollSections } from "$lib/data/cfop-oll";
import { pllSections } from "$lib/data/cfop-pll";
import type { AlgCase, AlgSection } from "$lib/data/types";
import { isCase } from "$lib/data/util";
import { zbllSubsets } from "$lib/data/zbll";
import { presentCase } from "./case-presentation";

describe("presentCase", () => {
    it("draws a table case as the state its algorithm solves, and plays it ending yellow up", () => {
        const view = presentCase({ alg: "(R U R') U2" });
        expect(view.diagram).toBe("R U R' U2");
        expect(view.player).toEqual({ setup: "x2", anchor: "end", mask: undefined });
    });

    it("draws a case with a setup as that state, and plays it from there", () => {
        const view = presentCase({ alg: "R U R'", setup: "R U' R'" });
        expect(view.diagram).toBe("R U R'");
        expect(view.player).toEqual({ setup: "x2 R U' R'", anchor: "start", mask: undefined });
    });

    it("masks the 3x3 player by stage, and leaves the last layer and other puzzles unmasked", () => {
        expect(presentCase({ alg: "R" }, "f2l").player.mask).toBe("EDGES:----IIII----,CORNERS:----IIII,CENTERS:------");
        expect(presentCase({ alg: "R" }, "oll").player.mask).toBe("EDGES:----OOOO----,CORNERS:----OOOO,CENTERS:------");
        expect(presentCase({ alg: "R" }, "ll").player.mask).toBeUndefined();
        expect(presentCase({ alg: "R" }, "f2l", "4x4x4").player.mask).toBeUndefined();
    });

    it("counts moves without rotations or brackets, and keeps bracketed groups together", () => {
        const view = presentCase({ alg: "y' (R' U' R) y", alternatives: ["U (R U' R')", "r U R' U'"] });
        expect(view.main).toEqual({ alg: "y' (R' U' R) y", chunks: ["y'", "(R' U' R)", "y"], moves: 3 });
        expect(view.alternatives.map((line) => line.moves)).toEqual([4, 4]);
    });

    it("shows and plays the display form, but draws from the algorithm", () => {
        const view = presentCase({ alg: "F R U2 R' F'", algDisplay: "F (R U U R') F'" });
        expect(view.main.alg).toBe("F (R U U R') F'");
        expect(view.main.moves).toBe(6);
        expect(view.diagram).toBe("F R U2 R' F'");
    });
});

const zbllSections = zbllSubsets.flatMap((subset) => subset.sections);
const TABLES: { title: string; sections: AlgSection[]; stage?: string }[] = [
    { title: "F2L", sections: f2lSections, stage: F2L_VIEW.stage },
    { title: "OLL", sections: ollSections },
    { title: "PLL", sections: pllSections },
    { title: "進階 F2L", sections: advancedF2lSections, stage: F2L_VIEW.stage },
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

const shownState = (diagram: string) => kpuzzle.defaultPattern().applyAlg(`x2 ${new Alg(diagram).invert()}`);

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
    it.each(CASES)("%s: the 3D player starts in the state the diagram shows", (_, c, stage) => {
        const { diagram, player, main } = presentCase(c, stage);
        const start = kpuzzle.defaultPattern().applyAlg(player.setup);
        const playerStart = player.anchor === "start" ? start : start.applyAlg(new Alg(main.alg).invert());
        expect(playerStart.isIdentical(shownState(diagram))).toBe(true);
    });

    it.each(CASES)("%s: the main line solves the case the diagram shows", (_, c, stage) => {
        const { diagram, main } = presentCase(c, stage);
        expect(solvedFor(stage, shownState(diagram).applyAlg(main.alg))).toBe(true);
    });

    it.each(CASES.filter(([, c]) => c.alternatives?.length))(
        "%s: every alternative solves the same case, after at most a U turn",
        (_, c, stage) => {
            const { diagram, alternatives } = presentCase(c, stage);
            for (const line of alternatives) {
                const solves = AUF.some((auf) => solvedFor(stage, shownState(diagram).applyAlg(`${auf} ${line.alg}`)));
                expect(solves, line.alg).toBe(true);
            }
        },
    );
});
