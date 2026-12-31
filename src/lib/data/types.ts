export interface AlgCase {
    alg: string;
    name: string;
    algDisplay?: string;
    alternatives?: string[];
    arrow?: string;
    setup?: string;
}

export interface CaseLink {
    id: string;
    href: string;
    label: string;
    current: boolean;
}

export const DIVIDER = "divider";

export type Stage = "f2l" | "ls" | "oll" | "ll";

export interface AlgSection {
    header: string;
    stage: Stage;
    algorithms: (AlgCase | typeof DIVIDER)[];
}

export interface AlgSubset {
    name: string;
    sections: AlgSection[];
}
