import raw from "./cross-plus-one.json";

export interface CrossStep {
    moves: string;
    stm: number;
    label: string;
    pairs: { corner: number; edge: number }[];
    stage?: "f2l" | "oll" | "pll" | "auf";
}

export interface CrossExample {
    id: string;
    solver: string;
    time: string;
    date: string;
    comp: string;
    reconstructor: string;
    url: string;
    scramble: string;
    inspection: string;
    cross: CrossStep;
    f2l: CrossStep[];
    rest: CrossStep[];
}

export const crossExamples = (raw as { examples: CrossExample[] }).examples;
