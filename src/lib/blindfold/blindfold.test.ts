import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cube3x3x3 } from "cubing/puzzles";
import type { KPuzzle } from "cubing/kpuzzle";
import { doScramble } from "./cube";
import { findCycle, findLetter, letterCode, pieceLetterGroups } from "./cycles";
import { randomRecognition } from "./recognition";

const FACES = "ULFRBD";
const TURNS = [...FACES].flatMap((face) => [face, `${face}2`, `${face}'`]);
const TOP_RIGHT_BOTTOM_LEFT: Record<string, string> = { U: "BRFL", L: "UFDB", F: "URDL", R: "UBDF", B: "ULDR", D: "FRBL" };
const EDGES = ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"];
const CORNERS = ["UFR", "URB", "UBL", "ULF", "DRF", "DFL", "DLB", "DBR"];
const SPEFFZ = {
    2: "UB UR UF UL LU LF LD LB FU FR FD FL RU RB RD RF BU BL BD BR DF DR DB DL",
    3: "UBL UBR UFR UFL LUB LUF LDF LDB FUL FUR FDR FDL RUF RUB RDB RDF BUR BUL BDL BDR DFL DFR DBR DBL",
};
const PIECE_TYPES = [
    { buffer: "UF", stickers: 2, count: 12 },
    { buffer: "UFR", stickers: 3, count: 8 },
] as const;

const named = (location: string) => location[0] + [...location.slice(1)].sort().join("");
const pieceOf = (location: string) => [...location].sort().join("");

function random(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function scrambles(count: number, length: number, seed: number) {
    const next = random(seed);
    return Array.from({ length: count }, () =>
        Array.from({ length }, () => TURNS[Math.floor(next() * TURNS.length)]).join(" "),
    );
}

const TWISTED = "R' D' R D R' D' R D U R' D' R D R' D' R D R' D' R D R' D' R D U'";
const SCRAMBLES = ["", TWISTED, "R2 L2 U D' F2", ...scrambles(60, 3, 1), ...scrambles(300, 25, 2)];

let kpuzzle: KPuzzle;

beforeAll(async () => {
    kpuzzle = await cube3x3x3.kpuzzle();
});

function homes(scramble: string) {
    const { patternData } = kpuzzle.defaultPattern().applyAlg(scramble);
    const home = new Map<string, string>();
    for (const [orbit, slots] of [["EDGES", EDGES], ["CORNERS", CORNERS]] as const) {
        const { pieces, orientation } = patternData[orbit];
        slots.forEach((slot, at) => {
            const turned = (location: string, by: number) => location.slice(by) + location.slice(0, by);
            for (let i = 0; i < slot.length; i++) {
                const from = (i + orientation[at]) % slot.length;
                home.set(named(turned(slot, i)), named(turned(slots[pieces[at]], from)));
            }
        });
    }
    return home;
}

function locationAt(face: string, row: number, col: number) {
    const [top, right, bottom, left] = TOP_RIGHT_BOTTOM_LEFT[face];
    return named(face + (row === 0 ? top : row === 2 ? bottom : "") + (col === 0 ? left : col === 2 ? right : ""));
}

function expectedFaces(scramble: string) {
    const home = homes(scramble);
    return [...FACES].map((face) =>
        [0, 1, 2].map((row) =>
            [0, 1, 2].map((col) => FACES.indexOf(row === 1 && col === 1 ? face : home.get(locationAt(face, row, col))![0])),
        ),
    );
}

describe("doScramble", () => {
    it("brings green up the right side of white, and red onto green's top, on R and U", () => {
        const [white, orange, green, red] = [0, 1, 2, 3];
        const [up] = doScramble("R");
        expect(up).toEqual(Array(3).fill([white, white, green]));
        const [, left, front] = doScramble("U");
        expect(front).toEqual([[red, red, red], [green, green, green], [green, green, green]]);
        expect(left[0]).toEqual([green, green, green]);
        expect(left[1]).toEqual([orange, orange, orange]);
    });

    it.each(TURNS)("turns %s like cubing.js", (turn) => {
        expect(doScramble(turn)).toEqual(expectedFaces(turn));
        expect(doScramble(`R U F ${turn}`)).toEqual(expectedFaces(`R U F ${turn}`));
    });

    it("matches cubing.js on whole scrambles", () => {
        for (const scramble of SCRAMBLES) expect(doScramble(scramble), scramble).toEqual(expectedFaces(scramble));
    });
});

describe("Speffz letters", () => {
    it.each([2, 3] as const)("names the %i-sticker pieces A to X", (stickers) => {
        const locations = SPEFFZ[stickers].split(" ");
        expect(locations.map(findLetter).join("")).toBe("ABCDEFGHIJKLMNOPQRSTUVWX");
        expect(Object.keys(letterCode).filter((l) => l.length === stickers)).toHaveLength(24);
    });

    it("gives a corner sticker one letter whichever way its other faces are written", () => {
        for (const [a, b, c] of CORNERS) expect(findLetter(a + b + c)).toBe(findLetter(a + c + b));
    });

    it.each([
        ["edge", 2],
        ["corner", 3],
    ] as const)("groups %s letters by the piece they sit on", (type, stickers) => {
        const expected = new Map<string, string>();
        SPEFFZ[stickers].split(" ").forEach((location, i) => {
            const piece = pieceOf(location);
            expected.set(piece, (expected.get(piece) ?? "") + "ABCDEFGHIJKLMNOPQRSTUVWX"[i]);
        });
        const groups = pieceLetterGroups(type).map((g) => g.join(""));
        expect(groups.toSorted()).toEqual([...expected.values()].toSorted());
    });
});

describe.each(PIECE_TYPES)("findCycle from $buffer", ({ buffer, stickers, count }) => {
    const trace = (scramble: string) => findCycle(doScramble(scramble), buffer, stickers);

    function sortedPieces(home: Map<string, string>) {
        const all = [...home].filter(([at]) => at.length === stickers);
        const displaced = new Set(all.filter(([at, to]) => pieceOf(at) !== pieceOf(to)).map(([at]) => pieceOf(at)));
        const turned = new Set(all.filter(([at, to]) => pieceOf(at) === pieceOf(to) && at !== to).map(([at]) => pieceOf(at)));
        return { displaced, turned };
    }

    it("lists nothing on a solved cube", () => {
        expect(trace("")).toEqual({ cycles: [], cyclesCode: [], misOriented: [], misOrientedCode: [] });
    });

    it("sends every sticker to where cubing.js says it belongs", () => {
        for (const scramble of SCRAMBLES) {
            const home = homes(scramble);
            for (const cycle of trace(scramble).cycles)
                for (let i = 1; i < cycle.length; i++) expect(named(cycle[i]), scramble).toBe(home.get(named(cycle[i - 1])));
        }
    });

    it("visits each displaced piece once, and closes on the piece it started from", () => {
        for (const scramble of SCRAMBLES) {
            const { cycles } = trace(scramble);
            const visited = cycles.flatMap((cycle) => cycle.slice(0, -1).map(pieceOf));
            expect(visited.toSorted(), scramble).toEqual([...sortedPieces(homes(scramble)).displaced].toSorted());
            for (const cycle of cycles) expect(pieceOf(cycle.at(-1)!)).toBe(pieceOf(cycle[0]));
        }
    });

    it("starts at the buffer unless the buffer piece is already home", () => {
        let away = 0;
        for (const scramble of SCRAMBLES) {
            const { cycles } = trace(scramble);
            const displaced = sortedPieces(homes(scramble)).displaced.has(pieceOf(buffer));
            if (displaced) away++;
            expect(cycles.findIndex((cycle) => cycle[0] === buffer), scramble).toBe(displaced ? 0 : -1);
        }
        expect(away).toBeGreaterThan(0);
        expect(away).toBeLessThan(SCRAMBLES.length);
    });

    it("lists each piece that is home but turned, once, by a sticker off the top and bottom", () => {
        let seen = 0;
        for (const scramble of SCRAMBLES) {
            const home = homes(scramble);
            const { misOriented } = trace(scramble);
            expect(misOriented.map(pieceOf).toSorted(), scramble).toEqual([...sortedPieces(home).turned].toSorted());
            for (const location of misOriented) {
                expect("UD").not.toContain(location[0]);
                if (stickers === 3) expect("UD").toContain(home.get(named(location))![0]);
            }
            seen += misOriented.length;
        }
        expect(seen).toBeGreaterThan(count);
    });

    it("gives the letters of the stickers it lists", () => {
        for (const scramble of SCRAMBLES) {
            const { cycles, cyclesCode, misOriented, misOrientedCode } = trace(scramble);
            const letter = (location: string) =>
                "ABCDEFGHIJKLMNOPQRSTUVWX"[SPEFFZ[stickers].split(" ").map(named).indexOf(named(location))];
            expect(cyclesCode).toEqual(cycles.map((cycle) => cycle.map(letter)));
            expect(misOrientedCode).toEqual(misOriented.map(letter));
        }
    });
});

describe("randomRecognition", () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([
        ["edge", 2],
        ["corner", 3],
    ] as const)("only shows real views of a %s, from every angle", (type, stickers) => {
        vi.spyOn(Math, "random").mockImplementation(random(3));
        const views = new Set<string>();
        for (let i = 0; i < 3000; i++) {
            const { letter, location, main, sides } = randomRecognition(type);
            expect(letter).toBe(findLetter(location));
            expect(FACES[main]).toBe(location[0]);
            const shown = sides.map((side) => (side < 0 ? "-" : FACES[side])).join("");
            const around = [...TOP_RIGHT_BOTTOM_LEFT[location[0]]].map((f) => (location.includes(f) ? f : "-")).join("");
            expect((around + around).includes(shown), `${location} ${shown}`).toBe(true);
            views.add(`${location} ${shown}`);
        }
        expect(new Set([...views].map((v) => v.split(" ")[0])).size).toBe(24);
        expect(views.size).toBe(24 * 4);
        expect([...views].every((v) => v.split(" ")[1].replaceAll("-", "").length === stickers - 1)).toBe(true);
    });
});
