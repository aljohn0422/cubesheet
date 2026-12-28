export interface AlgCase {
    alg: string;
    name: string;
    algDisplay?: string;
    alternatives?: string[];
    arrow?: string;
    setup?: string;
}

export const DIVIDER = "divider";

export type Stage = "f2l" | "oll" | "ll";

export interface AlgSection {
    header: string;
    stage: Stage;
    algorithms: (AlgCase | typeof DIVIDER)[];
}
