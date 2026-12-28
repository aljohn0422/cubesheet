import { FACE_NORMALS, FACES, type Face, type Vec3 } from "./orientation";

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

export function faceletCorners(facelet: number): Vec3[] {
    const face = FACES[Math.floor(facelet / 9)];
    const { right, down } = FACE_FRAMES[face];
    const centre = facePosition(face, facelet % 9).map((part, i) => part + FACE_NORMALS[face][i] / 2);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(
        ([across, along]) => centre.map((part, i) => part + (right[i] * across + down[i] * along) / 2) as Vec3,
    );
}

export const PIECES: Piece[] = (() => {
    const pieces = new Map<string, Piece>();
    FACES.forEach((face, f) => {
        for (let i = 0; i < 9; i++) {
            const position = facePosition(face, i);
            const key = position.join();
            const piece = pieces.get(key) ?? { position, facelets: FACES.map(() => null) };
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

export const PIECE_HALF = 0.489;
const EDGE_RADIUS = 0.05;
export const INNER_RADIUS = [0, 0.36, 0.32, 0.13];
const CORNER_STEPS = 8;
const BEVEL_STEPS = 4;

interface OutlinePoint {
    centre: [number, number];
    radius: number;
    out: [number, number];
}

function outline(radii: (across: number, along: number) => number): OutlinePoint[] {
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([u, v], corner) => {
        const radius = radii(u, v);
        const flat = PIECE_HALF - radius;
        return Array.from({ length: CORNER_STEPS + 1 }, (_, i) => {
            const angle = ((corner + i / CORNER_STEPS) * Math.PI) / 2;
            return { centre: [u * flat, v * flat], radius, out: [Math.cos(angle), Math.sin(angle)] } as OutlinePoint;
        });
    });
}

export function pieceMesh(position: Vec3): Float32Array {
    const data: number[] = [];
    const exposed = (axis: number, side: number) => position[axis] === side;
    const visible = position.filter((part) => part !== 0).length;
    const inner = INNER_RADIUS[visible];

    for (let axis = 0; axis < 3; axis++) {
        const side = position[axis];
        if (side === 0) continue;
        const [uAxis, vAxis] = side > 0 ? [(axis + 1) % 3, (axis + 2) % 3] : [(axis + 2) % 3, (axis + 1) % 3];
        const points = outline((u, v) => (exposed(uAxis, u) || exposed(vAxis, v) ? EDGE_RADIUS : inner));
        const floor = visible === 1 ? -PIECE_HALF : inner - PIECE_HALF;

        const vertex = (u: number, v: number, height: number, nu: number, nv: number, nn: number) => {
            const values = [0, 0, 0, 0, 0, 0];
            values[axis] = height * side;
            values[uAxis] = u;
            values[vAxis] = v;
            values[axis + 3] = nn * side;
            values[uAxis + 3] = nu;
            values[vAxis + 3] = nv;
            return values;
        };
        const ring = (inset: number, height: number, lean: number) =>
            points.map(({ centre, radius, out }) =>
                vertex(
                    centre[0] + out[0] * (radius - inset),
                    centre[1] + out[1] * (radius - inset),
                    height,
                    out[0] * Math.cos(lean),
                    out[1] * Math.cos(lean),
                    Math.sin(lean),
                ),
            );
        const rings = Array.from({ length: BEVEL_STEPS + 1 }, (_, i) => {
            const lean = ((1 - i / BEVEL_STEPS) * Math.PI) / 2;
            return ring(EDGE_RADIUS * (1 - Math.cos(lean)), PIECE_HALF - EDGE_RADIUS * (1 - Math.sin(lean)), lean);
        });
        rings.push(ring(0, floor, 0));

        points.forEach((_, i) => {
            const j = (i + 1) % points.length;
            data.push(...vertex(0, 0, PIECE_HALF, 0, 0, 1), ...rings[0][i], ...rings[0][j]);
            const covered = [points[i], points[j]].every(
                ({ out }) => exposed(uAxis, Math.round(out[0] * 1e6) / 1e6) || exposed(vAxis, Math.round(out[1] * 1e6) / 1e6),
            );
            for (let r = 0; r + 1 < rings.length - (covered ? 1 : 0); r++) {
                const [a, b, c, d] = [rings[r][i], rings[r + 1][i], rings[r + 1][j], rings[r][j]];
                data.push(...a, ...b, ...c, ...a, ...c, ...d);
            }
            const bottom = (at: number) => {
                const { centre, radius, out } = points[at];
                const tuck = (n: number, of: number) =>
                    exposed(of, Math.sign(n)) ? Math.sign(n) * Math.min(Math.abs(n), PIECE_HALF - EDGE_RADIUS) : n;
                return vertex(tuck(centre[0] + out[0] * radius, uAxis), tuck(centre[1] + out[1] * radius, vAxis), floor, 0, 0, -1);
            };
            data.push(...vertex(0, 0, floor, 0, 0, -1), ...bottom(j), ...bottom(i));
        });
    }
    return new Float32Array(data);
}

let meshes: { pieces: Float32Array[]; core: Float32Array } | undefined;

export function cubeMeshes() {
    return (meshes ??= {
        pieces: PIECES.map((piece) => pieceMesh(piece.position)),
        core: roundedCube(1, 0.999, 12),
    });
}
