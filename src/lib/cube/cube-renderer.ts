import { cubeMeshes, PIECES, type Piece } from "./cube-geometry";
import type { Part } from "./alg-steps";
import { HIDDEN } from "./cube-state";
import {
    ARROW_FRAGMENT_SHADER,
    ARROW_VERTEX_SHADER,
    FADE_FRAGMENT_SHADER,
    FADE_VERTEX_SHADER,
    FRAGMENT_SHADER,
    GROUND_FRAGMENT_SHADER,
    GROUND_VERTEX_SHADER,
    VERTEX_SHADER,
} from "./cube-shaders";
import { blinkAt, DEMO_WAIT, demoFrame, type DemoFrame } from "./demo-loop";
import { CubeMotion, TURN_MS, type Shape } from "./cube-motion";
import { conjugate, dot, FACE_NORMALS, FACES, fromAxisAngle, multiply, rotate, smoothstep, type Quat, type Vec3 } from "./orientation";

interface Program {
    program: WebGLProgram;
    uniform: (name: string) => WebGLUniformLocation | null;
}

const PLASTIC: Record<string, Vec3> = {
    U: [0.925, 0.93, 0.94],
    R: [0.9, 0.1, 0.14],
    F: [0.03, 0.7, 0.27],
    D: [1, 0.87, 0],
    L: [1, 0.46, 0],
    B: [0.02, 0.36, 0.86],
    [HIDDEN]: [0.5, 0.52, 0.56],
};
const CORE_COLOR: Vec3 = [0.13, 0.13, 0.15];

const FLAT = 0.9;
const ARROW_REACH = 2.1;
const HALF_ARROW_REACH = 2.45;
const ARROW_SCALE = [1, 1.5, 2];
const ARROW_STEPS = 72;
const NEXT_ARROW = { ink: [0.09, 0.09, 0.11] as Vec3, outline: 0.065 };
const BACK_ARROW = { ink: [0.77, 0.19, 0.1] as Vec3, outline: 0.1 };
const CAMERA_LATITUDE = 0.737;
const CAMERA_LONGITUDE = -0.52;
const VIEW = multiply(fromAxisAngle([1, 0, 0], CAMERA_LATITUDE), fromAxisAngle([0, 1, 0], CAMERA_LONGITUDE));
const TO_CAMERA = rotate(conjugate(VIEW), [0, 0, 1]);
const GROUND_GAP = 0.02;
const CORE_SIZE = 1.32;

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
}

function link(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(gl.getProgramInfoLog(program) ?? "Shader failed");
    }
    const locations = new Map<string, WebGLUniformLocation | null>();
    const uniform = (name: string) => {
        if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
        return locations.get(name)!;
    };
    gl.useProgram(program);
    return { program, uniform };
}

function addMesh(
    gl: WebGL2RenderingContext,
    program: WebGLProgram,
    data: Float32Array,
    attributes: [name: string, size: number][],
) {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const numbers = attributes.reduce((sum, [, size]) => sum + size, 0);
    let offset = 0;
    for (const [name, size] of attributes) {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, size, gl.FLOAT, false, numbers * 4, offset * 4);
        offset += size;
    }
    return { array, count: data.length / numbers };
}

const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
];

export interface Pose {
    rotations: Quat[];
    shape: Shape;
    orbit: Quat;
}

export const orbitBy = (latitude: number, longitude: number) =>
    multiply(conjugate(VIEW), multiply(fromAxisAngle([1, 0, 0], CAMERA_LATITUDE + latitude), fromAxisAngle([0, 1, 0], CAMERA_LONGITUDE + longitude)));

export class CubeRenderer {
    #gl: WebGL2RenderingContext;
    #pieces!: ReturnType<typeof addMesh>[];
    #core!: ReturnType<typeof addMesh>;
    #cube!: Program;
    #ground!: Program;
    #groundMesh!: ReturnType<typeof addMesh>;
    #arrow!: Program;
    #arrowMesh!: ReturnType<typeof addMesh>;
    #fade!: Program;
    #before!: WebGLTexture;
    #hasBefore = false;
    #facelets: string;
    #motion: CubeMotion;
    #demo: { parts: Part[]; start: number; speed: number } | null = null;
    #wayBack: { part: Part | null; start: number } | null = null;
    #strength = 1;
    #demoProgress = "";
    #pose: Pose | null = null;
    #dirty = true;
    #calm: boolean;

    constructor(gl: WebGL2RenderingContext, facelets: string, calm: boolean) {
        this.#gl = gl;
        this.#facelets = facelets;
        this.#calm = calm;
        this.#motion = new CubeMotion(calm ? 1 : TURN_MS);
        this.setUp();
    }

    setUp() {
        const gl = this.#gl;
        this.#ground = link(gl, GROUND_VERTEX_SHADER, GROUND_FRAGMENT_SHADER);
        this.#groundMesh = addMesh(gl, this.#ground.program, new Float32Array([-1, 1, 1, 1, -1, -1, 1, -1]), [["corner", 2]]);
        gl.uniform4fv(this.#ground.uniform("room"), VIEW);
        this.#arrow = link(gl, ARROW_VERTEX_SHADER, ARROW_FRAGMENT_SHADER);
        const strip = Array.from({ length: ARROW_STEPS + 1 }, (_, i) => (i / ARROW_STEPS) * 2 - 1);
        this.#arrowMesh = addMesh(gl, this.#arrow.program, new Float32Array(strip.flatMap((n) => [n, -1, n, 1])), [["corner", 2]]);
        this.#fade = link(gl, FADE_VERTEX_SHADER, FADE_FRAGMENT_SHADER);
        this.#before = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, this.#before);
        for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        this.#cube = link(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        const { program } = this.#cube;
        const { pieces, core } = cubeMeshes();
        const solid: [string, number][] = [["position", 3], ["normal", 3]];
        this.#pieces = pieces.map((mesh) => addMesh(gl, program, mesh, solid));
        this.#core = addMesh(gl, program, core, solid);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.enable(gl.CULL_FACE);
        gl.uniform3fv(this.#uniform("core"), CORE_COLOR);
        gl.uniform3fv(
            this.#uniform("faceNormals"),
            FACES.flatMap((face) => FACE_NORMALS[face]),
        );
        this.#dirty = true;
    }

    release() {
        this.#gl.getExtension("WEBGL_lose_context")?.loseContext();
    }

    resize(cssSize: number, ratio: number) {
        const { canvas } = this.#gl;
        canvas.width = canvas.height = Math.round(cssSize * ratio);
        this.#gl.viewport(0, 0, canvas.width, canvas.height);
        this.#dirty = true;
    }

    aim(quat: Quat, now: number) {
        this.#motion.aim(quat, now);
    }

    show(facelets: string, moves: string[], now: number) {
        this.#facelets = facelets;
        this.#dirty = true;
        if (moves.length === 0) this.#motion.stop();
        else for (const move of moves) this.#motion.turn(move, now);
    }

    demonstrate(facelets: string, hold: Quat, parts: Part[], speed: number, back: boolean, now: number) {
        this.#facelets = facelets;
        this.#motion.place(hold);
        this.#demo = parts.length > 0 ? { parts, start: now + DEMO_WAIT / speed, speed } : null;
        this.#wayBack = back ? { part: null, start: now } : null;
        this.#hasBefore = false;
        this.#dirty = true;
    }

    pointBack(part: Part | null, now: number) {
        this.#wayBack = part && { part, start: now };
        this.#dirty = true;
    }

    hold(facelets: string, pose: Pose) {
        this.#facelets = facelets;
        this.#motion.place(pose.orbit);
        this.#pose = pose;
        this.#dirty = true;
    }

    #demoAt(now: number): DemoFrame | null {
        if (!this.#demo) return null;
        const { parts, start, speed } = this.#demo;
        return demoFrame(parts, (now - start) * speed, this.#calm);
    }

    frame(now: number) {
        if (this.#motion.step(now)) this.#dirty = true;
        const demo = this.#motion.turning ? null : this.#demoAt(now);
        this.#strength = this.#wayBack && !this.#calm ? blinkAt(now - this.#wayBack.start) : 1;
        const demoProgress = `${demo?.key} ${this.#strength}`;
        if (demoProgress !== this.#demoProgress) this.#dirty = true;
        if (!this.#dirty || this.#gl.canvas.width === 0 || this.#gl.isContextLost()) return;
        this.#dirty = false;
        this.#demoProgress = demoProgress;
        this.#draw(this.#motion.shape(now), demo);
    }

    #draw(shape: Shape, demo: DemoFrame | null) {
        const view = multiply(VIEW, this.#motion.orientation);
        if (this.#pose) return this.#drawCube(view, this.#pose.shape, this.#pose.rotations);
        const fade = demo?.fade ?? 0;
        if (fade === 0) this.#hasBefore = false;
        if (fade === 0 || !this.#hasBefore) {
            this.#drawCube(view, demo?.turned?.shape ?? shape, demo?.turned?.rotations);
            for (const arrow of demo?.arrows ?? []) this.#drawArrow(view, arrow);
            if (this.#wayBack?.part && !this.#motion.turning) this.#drawArrow(view, this.#wayBack.part);
        }
        if (!demo || fade === 0) return;
        if (!this.#hasBefore) this.#keepPicture();
        this.#drawCube(view, shape);
        for (const arrow of demo.startArrows) this.#drawArrow(view, arrow);
        this.#drawBefore(fade);
    }

    #keepPicture() {
        const gl = this.#gl;
        gl.bindTexture(gl.TEXTURE_2D, this.#before);
        gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, gl.canvas.width, gl.canvas.height, 0);
        this.#hasBefore = true;
    }

    #drawBefore(share: number) {
        const gl = this.#gl;
        gl.useProgram(this.#fade.program);
        gl.uniform1f(this.#fade.uniform("share"), share);
        gl.bindTexture(gl.TEXTURE_2D, this.#before);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, 1 - share);
        gl.blendFunc(gl.ONE, gl.CONSTANT_ALPHA);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
    }

    #drawArrow(view: Quat, { axis, layers, quarters }: Part) {
        const gl = this.#gl;
        const { program, uniform } = this.#arrow;
        const camera = rotate(conjugate(this.#motion.orientation), TO_CAMERA);
        const seen = Object.values(FACE_NORMALS).filter(
            (normal) => dot(normal, camera) > 0 && Math.abs(dot(normal, axis)) < 0.5,
        );
        if (seen.length < 2) return;
        const turnsTo = (from: Vec3, to: Vec3) => dot(cross(axis, from), to) * quarters > 0;
        const [fromFace, toFace] = turnsTo(seen[0], seen[1]) ? seen : [seen[1], seen[0]];
        const half = Math.abs(quarters) === 2;
        gl.useProgram(program);
        gl.uniform4fv(uniform("body"), view);
        gl.uniform3fv(uniform("axis"), axis);
        gl.uniform3fv(uniform("fromFace"), fromFace);
        gl.uniform3fv(uniform("toFace"), toFace);
        gl.uniform1f(uniform("layer"), layers.reduce((sum, layer) => sum + layer, 0) / layers.length);
        gl.uniform1f(uniform("scale"), ARROW_SCALE[layers.length - 1]);
        gl.uniform1f(uniform("reach"), half ? HALF_ARROW_REACH : ARROW_REACH);
        const { ink, outline } = this.#wayBack ? BACK_ARROW : NEXT_ARROW;
        gl.uniform3fv(uniform("ink"), ink);
        gl.uniform1f(uniform("outline"), outline);
        gl.uniform1f(uniform("strength"), this.#strength);
        gl.uniform1f(uniform("heads"), half ? 2 : 1);
        gl.bindVertexArray(this.#arrowMesh.array);
        gl.disable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.#arrowMesh.count);
        gl.enable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.enable(gl.CULL_FACE);
    }

    #drawCube(view: Quat, shape: Shape, rotations?: Quat[]) {
        const gl = this.#gl;
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(this.#cube.program);
        this.#setShape(this.#cube, view, shape);

        const layers = shape.angles.map((angle) => (angle === 0 ? view : multiply(view, fromAxisAngle(shape.axis, angle))));
        gl.uniform1f(this.#uniform("size"), 1);
        const pieces = PIECES.map((piece, i) => {
            const placed = rotations ? rotate(rotations[i], piece.position) : piece.position;
            const layer = Math.round(dot(placed, shape.axis)) + 1;
            const rotation = rotations ? multiply(view, rotations[i]) : layers[layer];
            return { i, piece, rotation, angle: shape.angles[layer], near: rotate(rotation, piece.position)[2] };
        });
        for (const { i, piece, rotation, angle } of pieces.sort((a, b) => b.near - a.near)) {
            gl.uniform1f(this.#uniform("turned"), angle);
            this.#drawPiece(i, piece, rotation);
        }
        this.#drawCore(view);
        this.#drawGround(view, shape);
    }

    #uniform(name: string) {
        return this.#cube.uniform(name);
    }

    #setShape({ uniform }: Program, view: Quat, { axis, angles }: Shape) {
        const gl = this.#gl;
        gl.uniform4fv(uniform("body"), view);
        gl.uniform3fv(uniform("turnAxis"), axis);
        gl.uniform3fv(uniform("turnAngles"), angles);
        gl.uniform4fv(uniform("unturns"), angles.flatMap((angle) => fromAxisAngle(axis, -angle)));
    }

    #drawGround(view: Quat, shape: Shape) {
        const gl = this.#gl;
        const up = rotate(conjugate(this.#motion.outerOrientation), FACE_NORMALS.U);
        const reach = up.reduce((sum, part) => sum + Math.abs(part) * 1.5, 0);
        const flat = Math.max(0, (Math.max(...up.map(Math.abs)) - FLAT) / (1 - FLAT));
        if (flat === 0) return;
        gl.useProgram(this.#ground.program);
        gl.uniform1f(this.#ground.uniform("strength"), smoothstep(flat));
        this.#setShape(this.#ground, view, shape);
        gl.uniform1f(this.#ground.uniform("height"), reach + GROUND_GAP);
        gl.bindVertexArray(this.#groundMesh.array);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.#groundMesh.count);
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
