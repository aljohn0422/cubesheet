import { presentCase, type CaseLine } from "$lib/case-presentation";
import { advancedF2lSections } from "$lib/data/advanced-f2l";
import { f2lSections } from "$lib/data/cfop-f2l";
import { ollSections } from "$lib/data/cfop-oll";
import { pllSections } from "$lib/data/cfop-pll";
import type { AlgSection, Stage } from "$lib/data/types";
import { isCase } from "$lib/data/util";
import { zbllSubsets } from "$lib/data/zbll";
import { zbllNotes } from "$lib/data/zbll-notes";
import { zblsSubsets } from "$lib/data/zbls";
import { asInNote } from "$lib/zbll/note";
import { cardKey, type CardRef, type SetId } from "./deck";

export interface Card {
    ref: CardRef;
    stage: Stage;
    arrow?: string;
    line: CaseLine;
}

interface Known {
    stage: Stage;
    arrow?: string;
    lines: Map<string, CaseLine>;
}

const SETS: Record<SetId, AlgSection[]> = {
    f2l: f2lSections,
    oll: ollSections,
    pll: pllSections,
    "advanced-f2l": advancedF2lSections,
    zbls: zblsSubsets.flatMap((subset) => subset.sections),
    zbll: zbllSubsets.flatMap((subset) => subset.sections.map((section) => asInNote(section, zbllNotes[section.header]))),
};

const known = new Map<string, Known>();
for (const [set, sections] of Object.entries(SETS) as [SetId, AlgSection[]][]) {
    for (const { stage, algorithms } of sections) {
        for (const item of algorithms.filter(isCase)) {
            const { main, alternatives } = presentCase(item);
            const lines = new Map([...alternatives, main].map((line) => [line.alg, line]));
            known.set(cardKey({ set, name: item.name }), { stage, arrow: item.arrow, lines });
        }
    }
}
for (const item of Object.values(zbllNotes).flatMap((note) => note.rows.flatMap((row) => row.cases))) {
    const { main } = presentCase(item);
    known.get(cardKey({ set: "zbll", name: item.name }))?.lines.set(main.alg, main);
}

export function findCards(refs: CardRef[]): Card[] {
    return refs.flatMap((ref) => {
        const found = known.get(cardKey(ref));
        if (!found) return [];
        const { stage, arrow, lines } = found;
        return [{ ref, stage, arrow, line: lines.get(ref.alg) ?? presentCase({ alg: ref.alg }).main }];
    });
}

export const everyCard = (): Card[] =>
    [...known].flatMap(([key, { lines }]) => {
        const at = key.indexOf(":");
        const refs = [...lines.keys()].map((alg) => ({ set: key.slice(0, at) as SetId, name: key.slice(at + 1), alg }));
        return findCards(refs);
    });
