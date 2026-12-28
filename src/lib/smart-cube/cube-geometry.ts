import { FACE_NORMALS, type Face, type Vec3 } from "./orientation";

export const FACELET_FACES: Face[] = ["U", "R", "F", "D", "L", "B"];

const FACE_FRAMES: Record<Face, { right: Vec3; down: Vec3 }> = {
    U: { right: [1, 0, 0], down: [0, 0, 1] },
    R: { right: [0, 0, -1], down: [0, -1, 0] },
    F: { right: [1, 0, 0], down: [0, -1, 0] },
    D: { right: [1, 0, 0], down: [0, 0, -1] },
    L: { right: [0, 0, 1], down: [0, -1, 0] },
    B: { right: [-1, 0, 0], down: [0, -1, 0] },
};

export interface Piece {
    position: Vec3;
    facelets: (number | null)[];
}

function facePosition(face: Face, index: number): Vec3 {
    const { right, down } = FACE_FRAMES[face];
    const column = (index % 3) - 1;
    const row = Math.floor(index / 3) - 1;
    return FACE_NORMALS[face].map((part, i) => part + right[i] * column + down[i] * row) as Vec3;
}

export const PIECES: Piece[] = (() => {
    const pieces = new Map<string, Piece>();
    FACELET_FACES.forEach((face, f) => {
        for (let i = 0; i < 9; i++) {
            const position = facePosition(face, i);
            const key = position.join();
            const piece = pieces.get(key) ?? { position, facelets: FACELET_FACES.map(() => null) };
            piece.facelets[f] = f * 9 + i;
            pieces.set(key, piece);
        }
    });
    return [...pieces.values()];
})();

export function roundedCube(half: number, radius: number, roundSteps: number): Float32Array {
    const flat = half - radius;
    const arc = Array.from({ length: roundSteps }, (_, i) => flat + (radius * (i + 1)) / roundSteps);
    const lines = [...arc.map((n) => -n).reverse(), -flat, flat, ...arc];
    const data: number[] = [];

    const push = (axis: number, side: number, u: number, v: number) => {
        const point = [0, 0, 0];
        point[axis] = side * half;
        point[(axis + 1) % 3] = u * side;
        point[(axis + 2) % 3] = v;
        const inner = point.map((part) => Math.max(-flat, Math.min(flat, part)));
        const outward = point.map((part, i) => part - inner[i]);
        const length = Math.hypot(...outward);
        const normal = outward.map((part) => part / length);
        data.push(...inner.map((part, i) => part + normal[i] * radius), ...normal);
    };

    for (let axis = 0; axis < 3; axis++) {
        for (const side of [-1, 1]) {
            for (let i = 0; i + 1 < lines.length; i++) {
                for (let j = 0; j + 1 < lines.length; j++) {
                    const [u0, u1, v0, v1] = [lines[i], lines[i + 1], lines[j], lines[j + 1]];
                    for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]) {
                        push(axis, side, u, v);
                    }
                }
            }
        }
    }
    return new Float32Array(data);
}
