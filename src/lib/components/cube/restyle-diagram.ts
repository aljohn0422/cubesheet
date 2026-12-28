import { CUBE_COLORS } from "$lib/cube-colors";

export const BODY = "#2c2f36";
const HIDDEN = "#8a8f9a";
const SHRINK = 0.83;
const ROUNDING = 0.25;
const PADDING = 0.03;

export const PAINT: Record<string, string> = {
    "#fefe00": CUBE_COLORS.yellow,
    "#ee0000": CUBE_COLORS.red,
    "#0000f2": CUBE_COLORS.blue,
    "#00d800": CUBE_COLORS.green,
    "#ffa100": CUBE_COLORS.orange,
    "#ffffff": CUBE_COLORS.white,
    "#404040": HIDDEN,
};

type Point = [number, number];

export function roundSticker(corners: Point[]): { corners: Point[]; stroke: number } {
    const middle = [0, 1].map((axis) => corners.reduce((sum, corner) => sum + corner[axis], 0) / corners.length);
    const sides = corners.map(([x, y], i) => {
        const [nextX, nextY] = corners[(i + 1) % corners.length];
        return Math.hypot(nextX - x, nextY - y);
    });
    return {
        corners: corners.map(([x, y]) => [middle[0] + (x - middle[0]) * SHRINK, middle[1] + (y - middle[1]) * SHRINK]),
        stroke: Math.min(...sides) * ROUNDING,
    };
}

export function restyleDiagram(svg: SVGSVGElement) {
    svg.querySelector("rect")?.remove();
    for (const polygon of svg.querySelectorAll("polygon")) {
        const fill = polygon.getAttribute("fill")!.toLowerCase();
        if (fill === BODY) {
            polygon.setAttribute("stroke-width", String(PADDING * 2));
            continue;
        }
        const color = PAINT[fill] ?? fill;
        const { corners, stroke } = roundSticker([...polygon.points].map(({ x, y }) => [x, y]));
        polygon.setAttribute("points", corners.map((corner) => corner.join()).join(" "));
        polygon.setAttribute("fill", color);
        polygon.setAttribute("stroke", color);
        polygon.setAttribute("stroke-width", String(stroke));
    }
    const { x, y, width, height } = svg.getBBox();
    const side = Math.max(width, height) + PADDING * 2;
    svg.setAttribute("viewBox", [x + (width - side) / 2, y + (height - side) / 2, side, side].join(" "));
}
