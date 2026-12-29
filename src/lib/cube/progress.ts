const CENTERS_AND_CROSS = [4, 13, 16, 22, 25];
const NEAREST_PAIR = [12, 15, 23, 26];
const TOP_EDGES = [1, 3, 5, 7];

const inFirstTwoLayers = (facelet: number) => facelet > 8 && facelet % 9 > 2;

const SHOWN = {
    cross: (facelet: number) => CENTERS_AND_CROSS.includes(facelet),
    "first pair": (facelet: number) => CENTERS_AND_CROSS.includes(facelet) || NEAREST_PAIR.includes(facelet),
    "two layers": (facelet: number) => facelet === 4 || inFirstTwoLayers(facelet),
    "top cross": (facelet: number) => facelet === 4 || TOP_EDGES.includes(facelet) || inFirstTwoLayers(facelet),
    "top face": (facelet: number) => facelet < 9 || inFirstTwoLayers(facelet),
    whole: () => true,
};

export type Progress = keyof typeof SHOWN;

export const isShown = (progress: Progress, facelet: number) => SHOWN[progress](facelet);
