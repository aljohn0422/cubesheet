import { faceletCorners } from "./cube-geometry";
import { degrees, FACE_NORMALS, FACES, fromAxisAngle, multiply, rotate, type Face, type Quat, type Vec3 } from "./orientation";

export type DiagramView = "top" | "corner";
type Point = [number, number];

const DISTANCE = 15;
const RIM = 0.6;
const GAP = 0.075;
const EDGE = 0.042;
const ROUNDING: Record<DiagramView, { sticker: number; body: number }> = {
    top: { sticker: 0.17, body: 0.16 },
    corner: { sticker: 0.15, body: 0.09 },
};
const ARROW_LENGTH = 0.8;
const HEAD_LENGTH = 0.3;
const HEAD_WIDTH = 0.17;

const FACE_TIPS: Record<number, number> = { 0: 0, 2: 1, 8: 2, 6: 3 };
const RIM_TIPS: Record<number, number> = { 0: 3, 2: 2 };

const VIEWS: Record<DiagramView, Quat> = {
    top: fromAxisAngle([1, 0, 0], degrees(90)),
    corner: multiply(fromAxisAngle([1, 0, 0], degrees(34)), fromAxisAngle([0, 1, 0], degrees(-42))),
};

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

function rounded(corners: Point[], rounding: number, gap = 0): string {
    const path = corners.map((corner, i) => {
        const ends = [corners.at(i - 1)!, corners[(i + 1) % corners.length]];
        const [back, on] = ends.map((end) => towards(corner, end));
        const inset = gap && gap / 2 / Math.abs(back[0] * on[1] - back[1] * on[0]);
        const tip: Point = [corner[0] + (back[0] + on[0]) * inset, corner[1] + (back[1] + on[1]) * inset];
        const [from, to] = [back, on].map(([x, y], end): Point => {
            const room = Math.hypot(ends[end][0] - corner[0], ends[end][1] - corner[1]) - gap;
            const radius = Math.min(rounding, room * 0.48);
            return [tip[0] + x * radius, tip[1] + y * radius];
        });
        return `${i ? "L" : "M"}${at(from)}Q${at(tip)} ${at(to)}`;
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

function silhouette(name: DiagramView, drawn: { facelet: number; corners: Point[] }[]): Point[] {
    const tips = drawn.flatMap(({ facelet, corners }) => {
        const tip = corners[(name === "top" && facelet > 8 ? RIM_TIPS : FACE_TIPS)[facelet % 9]];
        return tip ? [tip] : [];
    });
    const unique = [...new Map(tips.map((tip) => [at(tip), tip])).values()];
    const angle = ([x, y]: Point) => Math.atan2(y, x);
    return unique.filter((tip) => Math.hypot(...tip) > 1).sort((a, b) => angle(a) - angle(b));
}

function layOut(name: DiagramView) {
    const view = VIEWS[name];
    const facing = FACES.filter((face) => rotate(view, FACE_NORMALS[face])[2] > 0.1);
    const facelets = Array.from({ length: 54 }, (_, facelet) => ({ facelet, face: FACES[Math.floor(facelet / 9)] }));
    const drawn = facelets.flatMap(({ facelet, face }) => {
        const corners = faceletCorners(facelet);
        if (facing.includes(face)) return [{ facelet, corners: corners.map((corner) => project(view, corner)) }];
        if (name === "corner" || face === "D" || facelet % 9 > 2) return [];
        return [{ facelet, corners: rimCorners(view, face, corners) }];
    });
    const points = drawn.flatMap(({ corners }) => corners);
    const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const side = Math.max(right - left, bottom - top) + EDGE * 2;
    const [x, y] = [(left + right - side) / 2, (top + bottom - side) / 2];
    const box = [x, y, side, side].map(number).join(" ");
    const rounding = ROUNDING[name];
    const body = { path: rounded(silhouette(name, drawn), rounding.body), stroke: EDGE * 2 };
    const stickers = drawn.map(({ facelet, corners }) => ({ facelet, path: rounded(corners, rounding.sticker, GAP) }));
    return { box, body, stickers };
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
    const [x, y] = towards(start, tip);
    const neck: Point = [tip[0] - x * HEAD_LENGTH, tip[1] - y * HEAD_LENGTH];
    const wing = (side: number): Point => [neck[0] - y * HEAD_WIDTH * side, neck[1] + x * HEAD_WIDTH * side];
    return { line: `M${at(start)}L${at(neck)}`, head: `M${at(tip)}L${at(wing(1))}L${at(wing(-1))}Z` };
}

export function diagramArrows(arrows: string) {
    const paths = [...arrows.matchAll(/U(\d)U(\d)/g)].map(([, from, to]) => arrowPaths(Number(from), Number(to)));
    return { lines: paths.map(({ line }) => line).join(""), heads: paths.map(({ head }) => head).join("") };
}
