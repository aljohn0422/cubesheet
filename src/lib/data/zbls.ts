import { f2lSections } from "./cfop-f2l";
import type { AlgSection, AlgSubset } from "./types";
import { isCase } from "./util";
import raw from "./zbls.json";

interface ZblsCase {
    f2l: string;
    name: string;
    setup: string;
    algorithms: string[];
}

const cases: ZblsCase[] = raw;
const VHLS = ["F2L 1", "F2L 2", "F2L 3", "F2L 4"];

function sectionOf(f2l: string): AlgSection {
    const algorithms = cases
        .filter((c) => c.f2l === f2l)
        .map(({ name, setup, algorithms: [alg, ...alternatives] }) => ({ name, setup, alg, alternatives }));
    return { header: f2l, stage: "ls", algorithms };
}

export const zblsSubsets: AlgSubset[] = [
    { name: "VHLS", sections: VHLS.map(sectionOf) },
    ...f2lSections.map(({ header, algorithms }) => ({
        name: header.split("、")[0],
        sections: algorithms
            .filter(isCase)
            .filter(({ name }) => !VHLS.includes(name))
            .map(({ name }) => sectionOf(name)),
    })),
];
