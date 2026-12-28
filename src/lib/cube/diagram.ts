import { faceletCorners, INNER_RADIUS } from "./cube-geometry";
import { degrees, FACE_NORMALS, FACES, fromAxisAngle, multiply, rotate, type Face, type Quat, type Vec3 } from "./orientation";

export type DiagramView = "top" | "corner";
type Point = [number, number];

const DISTANCE = 15;
const RIM = 0.6;
const GAP = 0.09;
const ROUNDING = 0.14;
const SEAM = 0.015;
const ARROW_LENGTH = 0.8;
const HEAD_LENGTH = 0.3;
const HEAD_WIDTH = 0.17;

const VIEWS: Record<DiagramView, Quat> = {
    top: fromAxisAngle([1, 0, 0], degrees(90)),
    corner: multiply(fromAxisAngle([1, 0, 0], degrees(34)), fromAxisAngle([0, 1, 0], degrees(-42))),
};
const RIM_FACES: Face[] = ["R", "F", "L", "B"];

const number = (n: number) => String(Math.round(n * 1000) / 1000 || 0);
const at = ([x, y]: Point) => `${number(x)} ${number(y)}`;
const between = ([ax, ay]: Point, [bx, by]: Point, share: number): Point => [ax + (bx - ax) * share, ay + (by - ay) * share];

function project(view: Quat, corner: Vec3): Point {
    const [x, y, z] = rotate(view, corner);
    const near = DISTANCE / (DISTANCE - z);
    return [x * near, -y * near];
}

const towards = ([ax, ay]: Point, [bx, by]: Point): Point => {
    const length = Math.hypot(bx - ax, by - ay);
    return [(bx - ax) / length, (by - ay) / length];
};

function sticker(corners: Point[]): string {
    const path = corners.map((corner, i) => {
        const [back, on] = [towards(corner, corners[(i + 3) % 4]), towards(corner, corners[(i + 1) % 4])];
        const inset = GAP / 2 / Math.abs(back[0] * on[1] - back[1] * on[0]);
        const tip: Point = [corner[0] + (back[0] + on[0]) * inset, corner[1] + (back[1] + on[1]) * inset];
        const along = ([x, y]: Point): Point => [tip[0] + x * ROUNDING, tip[1] + y * ROUNDING];
        return `${i ? "L" : "M"}${at(along(back))}Q${at(tip)} ${at(along(on))}`;
    });
    return `${path.join("")}Z`;
}

function plastic(view: Quat, facelet: number): string {
    const corners = faceletCorners(facelet);
    const [column, row] = [facelet % 3, Math.floor((facelet % 9) / 3)];
    const inner = INNER_RADIUS[1 + Number(column !== 1) + Number(row !== 1)];
    const point = (across: number, along: number) =>
        project(view, corners[0].map((part, i) => part + (corners[1][i] - part) * across + (corners[3][i] - part) * along) as Vec3);
    const path = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([right, down], i) => {
        const [edgeAcross, edgeAlong] = [column === right * 2, row === down * 2];
        const radius = edgeAcross || edgeAlong ? 0 : inner;
        const [inAcross, inAlong] = [1 - right * 2, 1 - down * 2];
        const across = right + (edgeAcross ? 0 : SEAM * inAcross);
        const along = down + (edgeAlong ? 0 : SEAM * inAlong);
        const ends = [point(across, along + inAlong * radius), point(across + inAcross * radius, along)];
        if (i % 2) ends.reverse();
        const start = `${i ? "L" : "M"}${at(ends[0])}`;
        return radius ? `${start}Q${at(point(across, along))} ${at(ends[1])}` : start;
    });
    return `${path.join("")}Z`;
}

function rimCorners(view: Quat, face: Face, corners: Vec3[]): Point[] {
    const [x, y] = rotate(view, FACE_NORMALS[face]);
    return corners.map((corner, i) => {
        const point = project(view, corner);
        return i < 2 ? point : [point[0] + x * RIM, point[1] - y * RIM];
    });
}

function layOut(name: DiagramView) {
    const view = VIEWS[name];
    const facing = FACES.filter((face) => rotate(view, FACE_NORMALS[face])[2] > 0.1);
    const facelets = Array.from({ length: 54 }, (_, facelet) => ({ facelet, face: FACES[Math.floor(facelet / 9)] }));
    const drawn = facelets.flatMap(({ facelet, face }) => {
        const corners = faceletCorners(facelet);
        if (facing.includes(face)) return [{ facelet, corners: corners.map((corner) => project(view, corner)) }];
        if (name === "corner" || !RIM_FACES.includes(face) || facelet % 9 > 2) return [];
        return [{ facelet, corners: rimCorners(view, face, corners) }];
    });
    const faces = facing.map((face) => {
        const first = FACES.indexOf(face) * 9;
        const outer = [0, 2, 8, 6].map((i, corner) => project(view, faceletCorners(first + i)[corner]));
        return { face, path: `M${outer.map(at).join("L")}Z` };
    });
    const points = drawn.flatMap(({ corners }) => corners);
    const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const side = Math.max(right - left, bottom - top);
    const box = [(left + right - side) / 2, (top + bottom - side) / 2, side, side].map(number).join(" ");
    const shape = (facelet: number, corners: Point[]) => (name === "corner" ? plastic(view, facelet) : sticker(corners));
    return { box, faces, stickers: drawn.map(({ facelet, corners }) => ({ facelet, path: shape(facelet, corners) })) };
}

const layouts: Partial<Record<DiagramView, ReturnType<typeof layOut>>> = {};
export const diagramLayout = (view: DiagramView) => (layouts[view] ??= layOut(view));

function arrowPaths(from: number, to: number) {
    const middleOf = (facelet: number) => {
        const [corner, , opposite] = faceletCorners(facelet).map((point) => project(VIEWS.top, point));
        return between(corner, opposite, 0.5);
    };
    const [a, b] = [middleOf(from), middleOf(to)];
    const [start, tip] = [between(b, a, (1 + ARROW_LENGTH) / 2), between(a, b, (1 + ARROW_LENGTH) / 2)];
    const length = Math.hypot(tip[0] - start[0], tip[1] - start[1]);
    const [x, y] = [(tip[0] - start[0]) / length, (tip[1] - start[1]) / length];
    const neck: Point = [tip[0] - x * HEAD_LENGTH, tip[1] - y * HEAD_LENGTH];
    const wing = (side: number): Point => [neck[0] - y * HEAD_WIDTH * side, neck[1] + x * HEAD_WIDTH * side];
    return { line: `M${at(start)}L${at(neck)}`, head: `M${at(tip)}L${at(wing(1))}L${at(wing(-1))}Z` };
}

export function diagramArrows(arrows: string) {
    const paths = [...arrows.matchAll(/U(\d)U(\d)/g)].map(([, from, to]) => arrowPaths(Number(from), Number(to)));
    return { lines: paths.map(({ line }) => line).join(""), heads: paths.map(({ head }) => head).join("") };
}
