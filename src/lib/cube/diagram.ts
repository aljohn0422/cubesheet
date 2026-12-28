import { faceletCorners } from "./cube-geometry";
import { degrees, FACE_NORMALS, FACES, fromAxisAngle, multiply, rotate, type Face, type Quat, type Vec3 } from "./orientation";

export type DiagramView = "top" | "corner";
type Point = [number, number];

const DISTANCE = 15;
const RIM = 0.6;
const STICKER = 0.92;
const ROUNDING = 0.14;
const MARGIN = 0.09;
const ARROW_LENGTH = 0.8;
const HEAD_LENGTH = 0.3;
const HEAD_WIDTH = 0.17;

const VIEWS: Record<DiagramView, Quat> = {
    top: fromAxisAngle([1, 0, 0], degrees(90)),
    corner: multiply(fromAxisAngle([1, 0, 0], degrees(30)), fromAxisAngle([0, 1, 0], degrees(-35))),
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

function sticker(corners: Point[]): string {
    const middle = between(between(corners[0], corners[1], 0.5), between(corners[2], corners[3], 0.5), 0.5);
    const shrunk = corners.map((corner) => between(middle, corner, STICKER));
    const path = shrunk.map((corner, i) => {
        const [before, after] = [shrunk[(i + 3) % 4], shrunk[(i + 1) % 4]];
        return `${i ? "L" : "M"}${at(between(corner, before, ROUNDING))}Q${at(corner)} ${at(between(corner, after, ROUNDING))}`;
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
    const bodyFaces = name === "corner" ? facing : [];
    const body = bodyFaces
        .map((face) => {
            const first = FACES.indexOf(face) * 9;
            const outer = [0, 2, 8, 6].map((i, corner) => project(view, faceletCorners(first + i)[corner]));
            return `M${outer.map(at).join("L")}Z`;
        })
        .join("");
    const points = drawn.flatMap(({ corners }) => corners);
    const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const side = Math.max(right - left, bottom - top) + MARGIN * 2;
    const box = [(left + right - side) / 2, (top + bottom - side) / 2, side, side].map(number).join(" ");
    return { box, body, stickers: drawn.map(({ facelet, corners }) => ({ facelet, path: sticker(corners) })) };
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
