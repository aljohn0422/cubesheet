import { CUBE_COLORS } from "$lib/cube-colors";
import {
    angleBetween,
    blend,
    FACE_NORMALS,
    fromAxisAngle,
    IDENTITY,
    multiply,
    rotate,
    type Face,
    type Quat,
    type Vec3,
} from "./orientation";
import { parseMove } from "./scramble-tracker";

interface Tile {
    face: Face;
    index: number;
    center: Vec3;
    right: Vec3;
    down: Vec3;
}

interface Turn {
    axis: number;
    layer: number;
    from: number;
    start: number;
}

const FACE_ORDER: Face[] = ["U", "R", "F", "D", "L", "B"];
const FACE_FRAMES: Record<Face, { right: Vec3; down: Vec3 }> = {
    U: { right: [1, 0, 0], down: [0, 0, 1] },
    R: { right: [0, 0, -1], down: [0, -1, 0] },
    F: { right: [1, 0, 0], down: [0, -1, 0] },
    D: { right: [1, 0, 0], down: [0, 0, -1] },
    L: { right: [0, 0, 1], down: [0, -1, 0] },
    B: { right: [-1, 0, 0], down: [0, -1, 0] },
};
const COLORS: Record<string, string> = {
    U: CUBE_COLORS.white,
    R: CUBE_COLORS.red,
    F: CUBE_COLORS.green,
    D: CUBE_COLORS.yellow,
    L: CUBE_COLORS.orange,
    B: CUBE_COLORS.blue,
};

const CAMERA_DISTANCE = 11;
const VIEW = multiply(fromAxisAngle([1, 0, 0], 0.52), fromAxisAngle([0, 1, 0], -0.56));
const LIGHT: Vec3 = [-0.33, 0.8, 0.5];
const BODY_HALF = 1.47;
const TILE_HALF = 0.455;
const TILE_RADIUS = 0.15;
const TILE_HEIGHT = 1.5;
const BODY_COLOR = "#26262b";
const TURN_MS = 130;
const FOLLOW_MS = 45;
const STILL = 0.0005;

const add = (a: Vec3, b: Vec3, scale: number): Vec3 => [
    a[0] + b[0] * scale,
    a[1] + b[1] * scale,
    a[2] + b[2] * scale,
];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const TILES: Tile[] = FACE_ORDER.flatMap((face, f) =>
    Array.from({ length: 9 }, (_, i) => {
        const { right, down } = FACE_FRAMES[face];
        const lifted = add([0, 0, 0], FACE_NORMALS[face], TILE_HEIGHT);
        const center = add(add(lifted, right, (i % 3) - 1), down, Math.floor(i / 3) - 1);
        return { face, index: f * 9 + i, center, right, down };
    }),
);

function shade(hex: string, light: number): string {
    const channels = [1, 3, 5].map((at) => Math.round(Math.min(255, parseInt(hex.slice(at, at + 2), 16) * light)));
    return `rgb(${channels.join(",")})`;
}

const axisVector = (axis: number, length: number): Vec3 =>
    [0, 1, 2].map((i) => (i === axis ? length : 0)) as Vec3;

export class CubeRenderer {
    #context: CanvasRenderingContext2D;
    #facelets: string;
    #target: Quat = IDENTITY;
    #shown: Quat = IDENTITY;
    #turn: Turn | null = null;
    #size = 0;
    #dirty = true;
    #lastFrame = 0;
    #calm: boolean;

    constructor(canvas: HTMLCanvasElement, facelets: string, calm: boolean) {
        this.#context = canvas.getContext("2d")!;
        this.#facelets = facelets;
        this.#calm = calm;
    }

    resize(cssSize: number, ratio: number) {
        const { canvas } = this.#context;
        canvas.width = canvas.height = Math.round(cssSize * ratio);
        this.#size = canvas.width;
        this.#dirty = true;
    }

    set orientation(quat: Quat) {
        this.#target = quat;
    }

    show(facelets: string, move: string | null, now: number) {
        this.#facelets = facelets;
        this.#dirty = true;
        if (!move || this.#calm) {
            this.#turn = null;
            return;
        }
        const { face, quarters } = parseMove(move);
        const normal = FACE_NORMALS[face];
        const axis = normal.findIndex((part) => part !== 0);
        const layer = normal[axis];
        const clockwise = quarters === 3 ? -1 : quarters;
        const pending = this.#turn?.axis === axis && this.#turn.layer === layer ? this.#angle(now) : 0;
        this.#turn = { axis, layer, from: pending + (layer * clockwise * Math.PI) / 2, start: now };
    }

    #angle(now: number): number {
        if (!this.#turn) return 0;
        const progress = Math.min(1, Math.max(0, (now - this.#turn.start) / TURN_MS));
        return this.#turn.from * (1 - progress) ** 3;
    }

    frame(now: number) {
        const elapsed = Math.min(100, now - this.#lastFrame);
        this.#lastFrame = now;
        if (angleBetween(this.#shown, this.#target) > STILL) {
            this.#shown = blend(this.#shown, this.#target, 1 - Math.exp(-elapsed / FOLLOW_MS));
            this.#dirty = true;
        }
        if (this.#turn) {
            this.#dirty = true;
            if (now - this.#turn.start >= TURN_MS) this.#turn = null;
        }
        if (!this.#dirty || this.#size === 0) return;
        this.#dirty = false;
        this.#draw(now);
    }

    #draw(now: number) {
        const context = this.#context;
        context.clearRect(0, 0, this.#size, this.#size);
        const view = multiply(VIEW, this.#shown);
        if (!this.#turn) {
            this.#drawSlab(view, 0, -1, 1);
            return;
        }
        const { axis, layer } = this.#turn;
        const turning = multiply(view, fromAxisAngle(axisVector(axis, 1), this.#angle(now)));
        const cameraSide = rotate(view, axisVector(axis, layer))[2] * CAMERA_DISTANCE > 0.5;
        const still = () => this.#drawSlab(view, axis, layer > 0 ? -1 : 0, layer > 0 ? 0 : 1);
        const moving = () => this.#drawSlab(turning, axis, layer, layer);
        for (const part of cameraSide ? [still, moving] : [moving, still]) part();
    }

    #project([x, y, z]: Vec3): [number, number] {
        const scale = (this.#size * 1.83) / (CAMERA_DISTANCE - z);
        return [this.#size / 2 + x * scale, this.#size / 2 - y * scale];
    }

    #facesCamera(normal: Vec3, point: Vec3): boolean {
        return dot(normal, [-point[0], -point[1], CAMERA_DISTANCE - point[2]]) > 0;
    }

    #drawSlab(view: Quat, axis: number, first: number, last: number) {
        const low = [-BODY_HALF, -BODY_HALF, -BODY_HALF];
        const high = [BODY_HALF, BODY_HALF, BODY_HALF];
        if (first > -1) low[axis] = first - 0.5;
        if (last < 1) high[axis] = last + 0.5;

        for (const face of FACE_ORDER) this.#drawBodyFace(view, face, low, high);
        for (const tile of TILES) {
            const layer = Math.max(-1, Math.min(1, Math.round(tile.center[axis])));
            if (layer >= first && layer <= last) this.#drawTile(view, tile);
        }
    }

    #drawBodyFace(view: Quat, face: Face, low: number[], high: number[]) {
        const normal = FACE_NORMALS[face];
        const { right, down } = FACE_FRAMES[face];
        const corners = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
        ].map(([u, v]) => {
            const direction = add(add(normal, right, u), down, v);
            return rotate(view, direction.map((part, i) => (part > 0 ? high[i] : low[i])) as Vec3);
        });
        if (!this.#facesCamera(rotate(view, normal), corners[0])) return;
        const context = this.#context;
        context.beginPath();
        corners.forEach((corner) => context.lineTo(...this.#project(corner)));
        context.closePath();
        context.fillStyle = context.strokeStyle = BODY_COLOR;
        context.lineJoin = "round";
        context.lineWidth = this.#size * 0.014;
        context.fill();
        context.stroke();
    }

    #drawTile(view: Quat, tile: Tile) {
        const normal = rotate(view, FACE_NORMALS[tile.face]);
        const center = rotate(view, tile.center);
        if (!this.#facesCamera(normal, center)) return;
        const right = rotate(view, tile.right);
        const down = rotate(view, tile.down);
        const at = (u: number, v: number) => this.#project(add(add(center, right, u), down, v));

        const context = this.#context;
        const inner = TILE_HALF - TILE_RADIUS;
        context.beginPath();
        context.moveTo(...at(-inner, -TILE_HALF));
        for (const [u, v] of [
            [1, -1],
            [1, 1],
            [-1, 1],
            [-1, -1],
        ]) {
            const alongFirst = u * v < 0;
            const enter = alongFirst ? at(u * inner, v * TILE_HALF) : at(u * TILE_HALF, v * inner);
            const leave = alongFirst ? at(u * TILE_HALF, v * inner) : at(u * inner, v * TILE_HALF);
            context.lineTo(...enter);
            context.quadraticCurveTo(...at(u * TILE_HALF, v * TILE_HALF), ...leave);
        }
        context.closePath();

        const light = 0.88 + 0.15 * Math.max(0, dot(normal, LIGHT));
        const color = COLORS[this.#facelets[tile.index]] ?? BODY_COLOR;
        const gloss = context.createLinearGradient(...at(-TILE_HALF, -TILE_HALF), ...at(TILE_HALF, TILE_HALF));
        gloss.addColorStop(0, shade(color, light * 1.07));
        gloss.addColorStop(1, shade(color, light * 0.95));
        context.fillStyle = gloss;
        context.fill();
    }
}
