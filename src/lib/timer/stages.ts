export const STAGES = ["cross", "f2l1", "f2l2", "f2l3", "f2l4", "oll", "pll"] as const;

const OLL = STAGES.indexOf("oll");
const F2L_DONE = STAGES.indexOf("f2l4");

export interface StageSplits {
    cross: number | null;
    f2l: number | null;
    pairs: (number | null)[];
    oll: number | null;
    pll: number | null;
}

const toHundredths = (ms: number) => Math.floor(ms / 10) * 10;

export function stageSplits(ends: readonly number[], timeMs: number): StageSplits {
    const cut = ends.map(toHundredths);
    if (cut.length === STAGES.length) cut[STAGES.length - 1] = toHundredths(timeMs);
    const between = (from: number, to: number) => (to < cut.length ? cut[to] - (from < 0 ? 0 : cut[from]) : null);
    return {
        cross: between(-1, 0),
        f2l: between(0, F2L_DONE),
        pairs: [1, 2, 3, 4].map((pair) => between(pair - 1, pair)),
        oll: between(F2L_DONE, OLL),
        pll: between(OLL, OLL + 1),
    };
}
