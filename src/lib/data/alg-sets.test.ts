import { describe, expect, it } from "vitest";
import { Alg } from "cubing/alg";
import { invertAlg, paint, stickersAfter } from "$lib/cube/cube-state";
import { navGroups } from "$lib/nav";
import { advancedF2lSections } from "./advanced-f2l";
import { f2lCases, f2lSections } from "./cfop-f2l";
import { ollSections } from "./cfop-oll";
import { pllSections } from "./cfop-pll";
import { DIVIDER, type AlgSection } from "./types";
import { isCase, lookup, picker, sumAlgs } from "./util";
import { zbllCount, zbllSubsets } from "./zbll";
import { zblsSubsets } from "./zbls";

const zbllSections = zbllSubsets.flatMap((subset) => subset.sections);

const zblsSections = zblsSubsets.flatMap((subset) => subset.sections);

const ALG_SETS: Record<string, AlgSection[]> = {
    "/333cfop/f2l": f2lSections,
    "/333cfop/oll": ollSections,
    "/333cfop/pll": pllSections,
    "/333advanced/f2l": advancedF2lSections,
    "/333advanced/zbls": zblsSections,
    "/333advanced/zbll": zbllSections,
};

const chapters = navGroups.flatMap((group) => group.items);
const cases = Object.entries(ALG_SETS).flatMap(([url, sections]) =>
    sections.flatMap((section) => section.algorithms.filter(isCase).map((c) => ({ url, section, c }))),
);

describe("chapter counts", () => {
    it.each(chapters.filter((chapter) => chapter.extent !== undefined).map((chapter) => [chapter.title, chapter] as const))(
        "%s shows the number of cases its page lists",
        (_, chapter) => {
            expect(ALG_SETS[chapter.url!], `no alg set registered for ${chapter.url}`).toBeDefined();
            expect(chapter.extent).toBe(sumAlgs(ALG_SETS[chapter.url!]));
        },
    );

    it("gives every alg set a count in the nav", () => {
        for (const url of Object.keys(ALG_SETS)) {
            expect(chapters.find((chapter) => chapter.url === url)?.extent, url).toBeDefined();
        }
    });

    it("counts every ZBLL case once", () => {
        expect(sumAlgs(zbllSections)).toBe(zbllCount);
        expect(zbllSubsets.reduce((sum, subset) => sum + subset.count, 0)).toBe(zbllCount);
    });
});

describe("ZBLS", () => {
    const names = zblsSections.map((section) => section.header);

    it("has every F2L case once, the 32 VHLS cases first", () => {
        expect([...names].sort()).toEqual(f2lCases.map((c) => c.name).sort());
        expect(sumAlgs(zblsSubsets[0].sections)).toBe(32);
    });

    it.each(zblsSections.map((section) => [section.header, section] as const))("%s has the pair where the F2L page has it", (name, section) => {
        const hidden = paint("hidden");
        const pair = (setup: string) =>
            ["", "U", "U2", "U'"].flatMap((auf) =>
                ["", "y", "y2", "y'"].map((turn) => stickersAfter(`x2 ${turn} ${setup} ${auf}`).map((from) => hidden[from]).join("")),
            );
        const onPage = pair(invertAlg(f2lCases.find((c) => c.name === name)!.alg));
        for (const c of section.algorithms.filter(isCase)) expect(onPage, c.name).toContain(pair(c.setup!)[0]);
    });

    it("has no two cases that look the same", () => {
        const yellowEdges = paint("yellow edges");
        const looks = zblsSections.flatMap((section) =>
            section.algorithms.filter(isCase).map(
                (c) => ["", "U", "U2", "U'"].map((auf) => stickersAfter(`x2 ${c.setup} ${auf}`).map((from) => yellowEdges[from]).join("")).sort()[0],
            ),
        );
        expect(new Set(looks).size).toBe(302);
    });
});

describe("cases", () => {
    it.each(cases.map(({ url, section, c }) => [`${url} ${section.header} ${c.name}`, c] as const))(
        "%s has a name and algorithms cubing.js can read",
        (_, c) => {
            expect(c.name.trim()).not.toBe("");
            for (const alg of [c.alg, c.algDisplay, c.setup, ...(c.alternatives ?? [])]) {
                if (alg === undefined) continue;
                expect(alg.trim()).not.toBe("");
                expect(() => new Alg(alg)).not.toThrow();
            }
        },
    );

    it("never lists the same case twice in one section", () => {
        for (const sections of Object.values(ALG_SETS)) {
            for (const section of sections) {
                const names = section.algorithms.filter(isCase).map((c) => c.name);
                expect(new Set(names).size, section.header).toBe(names.length);
            }
        }
    });
});

describe("looking cases up by name", () => {
    it("finds a case and keeps dividers", () => {
        expect(lookup(f2lCases)("F2L 1").name).toBe("F2L 1");
        expect(picker(f2lCases)(["F2L 1", DIVIDER, "F2L 2"]).map((c) => (isCase(c) ? c.name : c))).toEqual([
            "F2L 1",
            DIVIDER,
            "F2L 2",
        ]);
    });

    it("fails loudly on a name that does not exist", () => {
        expect(() => lookup(f2lCases)("F2L 99")).toThrow('No case named "F2L 99"');
        expect(() => picker(f2lCases)(["F2L 1", "F2L 2l"])).toThrow('No case named "F2L 2l"');
    });
});
