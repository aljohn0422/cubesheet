import type { Face } from "./orientation";

export const SOLVED = [..."URFDLB"].map((face) => face.repeat(9)).join("");
export const COLOR_NAMES: Record<Face, string> = { U: "白", R: "紅", F: "綠", D: "黃", L: "橘", B: "藍" };
export const holdName = (up: Face, front: Face) => `${COLOR_NAMES[up]}上${COLOR_NAMES[front]}前`;
