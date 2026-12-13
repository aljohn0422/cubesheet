import { DIVIDER, type AlgCase, type AlgSection } from "./types";

export const isCase = (item: AlgCase | typeof DIVIDER): item is AlgCase => item !== DIVIDER;

export const countAlgs = (section: AlgSection) => section.algorithms.filter(isCase).length;

export const sumAlgs = (sections: AlgSection[]) =>
    sections.reduce((sum, section) => sum + countAlgs(section), 0);

export function lookup(cases: AlgCase[]) {
    const byName = new Map(cases.map((c) => [c.name, c]));
    return (name: string) => {
        const found = byName.get(name);
        if (!found) throw new Error(`No case named "${name}"`);
        return found;
    };
}

export const picker = (cases: AlgCase[]) => {
    const find = lookup(cases);
    return (names: string[]) => names.map((name) => (name === DIVIDER ? DIVIDER : find(name)));
};
