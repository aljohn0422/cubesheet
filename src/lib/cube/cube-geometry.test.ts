import { describe, expect, it } from "vitest";
import { PIECE_HALF, pieceMesh, PIECES, roundedCube } from "./cube-geometry";

const COLORS = "URFDLB";

function pieceColors(facelets: string): Record<string, string> {
    return Object.fromEntries(
        PIECES.map((piece) => [
            piece.position.join(),
            piece.facelets.map((at, f) => (at === null ? "" : COLORS[f] + facelets[at])).join(" ").trim(),
        ]),
    );
}

describe("pieces", () => {
    it("are 8 corners, 12 edges and 6 centres using every facelet once", () => {
        const sizes = PIECES.map((piece) => piece.facelets.filter((at) => at !== null).length);
        expect([1, 2, 3].map((n) => sizes.filter((size) => size === n).length)).toEqual([6, 12, 8]);
        const used = PIECES.flatMap((piece) => piece.facelets.filter((at) => at !== null));
        expect(used.sort((a, b) => a - b)).toEqual(Array.from({ length: 54 }, (_, i) => i));
    });

    it("put the pieces of an R turn where they belong", () => {
        const after = pieceColors("UUFUUFUUFRRRRRRRRRFFDFFDFFDDDBDDBDDBLLLLLLLLLUBBUBBUBB");
        expect(after["1,1,1"]).toBe("UF RR FD");
        expect(after["1,1,-1"].split(/\s+/)).toEqual(["UF", "RR", "BU"]);
        expect(after["-1,1,1"].split(/\s+/)).toEqual(["UU", "FF", "LL"]);
    });
});

describe("meshes", () => {
    it.each<[string, Float32Array]>([
        ["core", roundedCube(0.5, 0.1, 3)],
        ...PIECES.map((piece) => [`piece ${piece.position}`, pieceMesh(piece.position)] as [string, Float32Array]),
    ])("%s faces outward everywhere and stays inside its size", (_, mesh) => {
        for (let i = 0; i < mesh.length; i += 18) {
            const [a, b, c] = [0, 6, 12].map((at) => [...mesh.slice(i + at, i + at + 3)]);
            const [u, v] = [b, c].map((p) => p.map((part, k) => part - a[k]));
            const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
            const outward = cross.reduce((sum, part, k) => sum + part * mesh[i + 3 + k], 0);
            expect(outward).toBeGreaterThan(-1e-6);
            expect(Math.max(...a.map(Math.abs))).toBeLessThanOrEqual(0.5 + 1e-6);
        }
    });

    it("round a piece only where it meets the pieces around a centre", () => {
        const reach = (position: [number, number, number], u: number, v: number) => {
            const mesh = pieceMesh(position);
            let best = 0;
            for (let i = 0; i < mesh.length; i += 6) if (mesh[i + 5] > 0.9) best = Math.max(best, mesh[i] * u + mesh[i + 1] * v);
            return best / (2 * PIECE_HALF);
        };
        const [centre, edgeIn, edgeOut] = [reach([0, 0, 1], 1, 1), reach([0, 1, 1], 1, -1), reach([0, 1, 1], 1, 1)];
        expect(centre).toBeLessThan(0.82);
        expect(edgeIn).toBeLessThan(0.85);
        expect(edgeOut).toBeGreaterThan(0.9);
    });
});
