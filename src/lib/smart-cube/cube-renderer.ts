import { FACELET_FACES, pieceMesh, PIECES, roundedCube, type Piece } from "./cube-geometry";
import type { Part } from "./alg-steps";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./cube-shaders";
import {
    angleBetween,
    blend,
    FACE_NORMALS,
    fromAxisAngle,
    IDENTITY,
    multiply,
    rotate,
    type Quat,
    type Vec3,
} from "./orientation";
import { parseMove } from "./scramble-tracker";

interface Turn {
    axis: number;
    layer: number;
    from: number;
    start: number;
}

const PLASTIC: Record<string, Vec3> = {
    U: [0.925, 0.93, 0.94],
    R: [0.9, 0.1, 0.14],
    F: [0.03, 0.7, 0.27],
    D: [1, 0.87, 0],
    L: [1, 0.46, 0],
    B: [0.02, 0.36, 0.86],
};
const CORE_COLOR: Vec3 = [0.13, 0.13, 0.15];

const CAMERA_DISTANCE = 11;
const ZOOM = 3.6;
const VIEW = multiply(fromAxisAngle([1, 0, 0], 0.737), fromAxisAngle([0, 1, 0], -0.52));
const CORE_SIZE = 1.32;
const TURN_MS = 180;
const FOLLOW_MS = 45;
const STILL = 0.0005;
const DEMO_WAIT = 700;
const DEMO_QUARTER = 650;
const DEMO_GAP = 150;
const DEMO_HOLD = 600;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
}

function link(gl: WebGL2RenderingContext): WebGLProgram {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed");
    }
    return program;
}

function addMesh(gl: WebGL2RenderingContext, program: WebGLProgram, mesh: Float32Array) {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
    ["position", "normal"].forEach((name, i) => {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 24, i * 12);
    });
    return { array, count: mesh.length / 6 };
}

const axisVector = (axis: number): Vec3 => [0, 1, 2].map((i) => (i === axis ? 1 : 0)) as Vec3;

export class CubeRenderer {
    #gl: WebGL2RenderingContext;
    #pieces!: ReturnType<typeof addMesh>[];
    #core!: ReturnType<typeof addMesh>;
    #uniform!: (name: string) => WebGLUniformLocation | null;
    #facelets: string;
    #target: Quat = IDENTITY;
    #shown: Quat = IDENTITY;
    #turn: Turn | null = null;
    #demo: { parts: Part[]; start: number; speed: number } | null = null;
    #dirty = true;
    #lastFrame = 0;
    #calm: boolean;

    constructor(gl: WebGL2RenderingContext, facelets: string, calm: boolean) {
        this.#gl = gl;
        this.#facelets = facelets;
        this.#calm = calm;
        this.setUp();
    }

    setUp() {
        const gl = this.#gl;
        const program = link(gl);
        const locations = new Map<string, WebGLUniformLocation | null>();
        this.#uniform = (name) => {
            if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
            return locations.get(name)!;
        };
        gl.useProgram(program);
        this.#pieces = PIECES.map((piece) => addMesh(gl, program, pieceMesh(piece.position)));
        this.#core = addMesh(gl, program, roundedCube(1, 0.999, 12));
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.uniform1f(this.#uniform("cameraDistance"), CAMERA_DISTANCE);
        gl.uniform1f(this.#uniform("zoom"), ZOOM);
        gl.uniform3fv(this.#uniform("core"), CORE_COLOR);
        gl.uniform3fv(
            this.#uniform("faceNormals"),
            FACELET_FACES.flatMap((face) => FACE_NORMALS[face]),
        );
        this.#dirty = true;
    }

    resize(cssSize: number, ratio: number) {
        const { canvas } = this.#gl;
        canvas.width = canvas.height = Math.round(cssSize * ratio);
        this.#gl.viewport(0, 0, canvas.width, canvas.height);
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

    demonstrate(parts: Part[], speed: number, now: number) {
        this.#demo = parts.length > 0 ? { parts, start: now + DEMO_WAIT / speed, speed } : null;
        this.#dirty = true;
    }

    #demoRotations(now: number): { rotations: Quat[]; open: number } | null {
        if (!this.#demo || now < this.#demo.start) return null;
        const { parts, start, speed } = this.#demo;
        const elapsed = (now - start) * speed;
        const lengths = parts.map((part) => DEMO_QUARTER * (Math.abs(part.quarters) === 2 ? 1.6 : 1) + DEMO_GAP);
        const length = lengths.reduce((sum, part) => sum + part, 0) + DEMO_HOLD + DEMO_WAIT;
        if (this.#calm && elapsed > length) return null;
        let left = elapsed % length;
        if (left > length - DEMO_WAIT) return null;
        const progress = parts.map((_, i) => {
            const share = Math.min(1, Math.max(0, left / (lengths[i] - DEMO_GAP)));
            left -= lengths[i];
            return share * share * (3 - 2 * share);
        });
        const open = Math.max(...parts.map((part, i) => Math.abs(Math.sin(progress[i] * part.quarters * Math.PI))));
        const rotations = PIECES.map((piece) =>
            parts.reduce<Quat>((rotation, { axis, layers, quarters }, i) => {
                const layer = Math.round(rotate(rotation, piece.position).reduce((sum, n, k) => sum + n * axis[k], 0));
                if (progress[i] === 0 || !layers.includes(layer)) return rotation;
                return multiply(fromAxisAngle(axis, (progress[i] * quarters * Math.PI) / 2), rotation);
            }, IDENTITY),
        );
        return { rotations, open };
    }

    #angle(now: number): number {
        if (!this.#turn) return 0;
        const progress = Math.min(1, Math.max(0, (now - this.#turn.start) / TURN_MS));
        return this.#turn.from * (1 - progress) ** 2;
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
        if (this.#demo) this.#dirty = true;
        if (!this.#dirty || this.#gl.canvas.width === 0 || this.#gl.isContextLost()) return;
        this.#dirty = false;
        this.#draw(now);
    }

    #draw(now: number) {
        const gl = this.#gl;
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const view = multiply(VIEW, this.#shown);
        this.#drawCore(view);

        const turn = this.#turn;
        const turning = turn ? multiply(view, fromAxisAngle(axisVector(turn.axis), this.#angle(now))) : view;
        gl.uniform1f(this.#uniform("size"), 1);
        const demo = turn ? null : this.#demoRotations(now);
        const open = turn ? Math.abs(Math.sin(this.#angle(now) * 2)) : (demo?.open ?? 0);
        gl.uniform1f(this.#uniform("closed"), 1 - open);
        for (const [i, piece] of PIECES.entries()) {
            if (demo) {
                this.#drawPiece(i, piece, multiply(view, demo.rotations[i]));
                continue;
            }
            const moves = turn !== null && piece.position[turn.axis] === turn.layer;
            this.#drawPiece(i, piece, moves ? turning : view);
        }
    }

    #drawCore(view: Quat) {
        const gl = this.#gl;
        gl.bindVertexArray(this.#core.array);
        gl.uniform4fv(this.#uniform("rotation"), view);
        gl.uniform3f(this.#uniform("offset"), 0, 0, 0);
        gl.uniform1f(this.#uniform("size"), CORE_SIZE);
        gl.uniform4fv(this.#uniform("plastics"), new Float32Array(24));
        gl.drawArrays(gl.TRIANGLES, 0, this.#core.count);
    }

    #drawPiece(index: number, piece: Piece, rotation: Quat) {
        const gl = this.#gl;
        const plastics = piece.facelets.flatMap((facelet) =>
            facelet === null ? [0, 0, 0, 0] : [...(PLASTIC[this.#facelets[facelet]] ?? CORE_COLOR), 1],
        );
        gl.uniform4fv(this.#uniform("rotation"), rotation);
        gl.uniform3fv(this.#uniform("offset"), piece.position);
        gl.uniform4fv(this.#uniform("plastics"), plastics);
        gl.bindVertexArray(this.#pieces[index].array);
        gl.drawArrays(gl.TRIANGLES, 0, this.#pieces[index].count);
    }
}
