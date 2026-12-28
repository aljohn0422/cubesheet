import { FACELET_FACES, pieceMesh, PIECES, roundedCube, type Piece } from "./cube-geometry";
import type { Part } from "./alg-steps";
import { FRAGMENT_SHADER, GROUND_FRAGMENT_SHADER, GROUND_VERTEX_SHADER, VERTEX_SHADER } from "./cube-shaders";
import { CubeMotion, type Shape } from "./cube-motion";
import { conjugate, FACE_NORMALS, fromAxisAngle, IDENTITY, multiply, rotate, type Quat, type Vec3 } from "./orientation";

interface Demo {
    progress: string;
    rotations: Quat[];
    shape: Shape;
}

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
};
const CORE_COLOR: Vec3 = [0.13, 0.13, 0.15];

const CAMERA_DISTANCE = 11;
const ZOOM = 3.35;
const LIFT = 0.04;
const FLAT = 0.9;
const GROUND_GAP = 0.02;
const VIEW = multiply(fromAxisAngle([1, 0, 0], 0.737), fromAxisAngle([0, 1, 0], -0.52));
const CORE_SIZE = 1.32;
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
    gl.uniform1f(uniform("cameraDistance"), CAMERA_DISTANCE);
    gl.uniform1f(uniform("zoom"), ZOOM);
    gl.uniform1f(uniform("lift"), LIFT);
    return { program, uniform };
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

function addGround(gl: WebGL2RenderingContext, program: WebGLProgram) {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, 1, 1, -1, -1, 1, -1]), gl.STATIC_DRAW);
    const location = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    return array;
}

export class CubeRenderer {
    #gl: WebGL2RenderingContext;
    #pieces!: ReturnType<typeof addMesh>[];
    #core!: ReturnType<typeof addMesh>;
    #cube!: Program;
    #ground!: Program;
    #groundArray!: WebGLVertexArrayObject;
    #facelets: string;
    #motion = new CubeMotion();
    #demo: { parts: Part[]; start: number; speed: number } | null = null;
    #demoProgress = "";
    #dirty = true;
    #calm: boolean;

    constructor(gl: WebGL2RenderingContext, facelets: string, calm: boolean) {
        this.#gl = gl;
        this.#facelets = facelets;
        this.#calm = calm;
        this.setUp();
    }

    setUp() {
        const gl = this.#gl;
        this.#ground = link(gl, GROUND_VERTEX_SHADER, GROUND_FRAGMENT_SHADER);
        this.#groundArray = addGround(gl, this.#ground.program);
        gl.uniform4fv(this.#ground.uniform("room"), VIEW);
        this.#cube = link(gl, VERTEX_SHADER, FRAGMENT_SHADER);
        const { program } = this.#cube;
        this.#pieces = PIECES.map((piece) => addMesh(gl, program, pieceMesh(piece.position)));
        this.#core = addMesh(gl, program, roundedCube(1, 0.999, 12));
        gl.enable(gl.DEPTH_TEST);
        gl.enable(gl.CULL_FACE);
        gl.uniform3fv(this.#uniform("core"), CORE_COLOR);
        gl.uniform3fv(
            this.#uniform("faceNormals"),
            FACELET_FACES.flatMap((face) => FACE_NORMALS[face]),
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

    place(quat: Quat) {
        this.#motion.place(quat);
        this.#dirty = true;
    }

    show(facelets: string, moves: string[], now: number) {
        this.#facelets = facelets;
        this.#dirty = true;
        if (moves.length === 0 || this.#calm) this.#motion.stop();
        else for (const move of moves) this.#motion.turn(move, now);
    }

    demonstrate(parts: Part[], speed: number, now: number) {
        this.#demo = parts.length > 0 ? { parts, start: now + DEMO_WAIT / speed, speed } : null;
        this.#dirty = true;
    }

    #demoRotations(now: number): Demo | null {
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
        const moving = Math.max(0, progress.findIndex((share) => share < 1));
        const { axis, layers, quarters } = parts[moving];
        const shape = {
            axis: axis.map(Math.round) as Vec3,
            angles: [-1, 0, 1].map((layer) =>
                layers.includes(layer) ? ((progress[moving] % 1) * quarters * Math.PI) / 2 : 0,
            ) as Vec3,
        };
        const rotations = PIECES.map((piece) =>
            parts.reduce<Quat>((rotation, { axis, layers, quarters }, i) => {
                const layer = Math.round(rotate(rotation, piece.position).reduce((sum, n, k) => sum + n * axis[k], 0));
                if (progress[i] === 0 || !layers.includes(layer)) return rotation;
                return multiply(fromAxisAngle(axis, (progress[i] * quarters * Math.PI) / 2), rotation);
            }, IDENTITY),
        );
        return { progress: progress.join(), rotations, shape };
    }

    frame(now: number) {
        if (this.#motion.step(now)) this.#dirty = true;
        const demo = this.#motion.turning ? null : this.#demoRotations(now);
        const demoProgress = demo?.progress ?? "";
        if (demoProgress !== this.#demoProgress) this.#dirty = true;
        if (!this.#dirty || this.#gl.canvas.width === 0 || this.#gl.isContextLost()) return;
        this.#dirty = false;
        this.#demoProgress = demoProgress;
        this.#draw(now, demo);
    }

    #draw(now: number, demo: Demo | null) {
        const gl = this.#gl;
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const view = multiply(VIEW, this.#motion.orientation);
        const shape = demo?.shape ?? this.#motion.shape(now);
        this.#drawGround(view, shape);
        gl.useProgram(this.#cube.program);
        this.#setShape(this.#cube, view, shape);
        this.#drawCore(view);

        const layers = shape.angles.map((angle) => (angle === 0 ? view : multiply(view, fromAxisAngle(shape.axis, angle))));
        const axis = shape.axis.findIndex((part) => part !== 0);
        gl.uniform1f(this.#uniform("size"), 1);
        for (const [i, piece] of PIECES.entries()) {
            this.#drawPiece(i, piece, demo ? multiply(view, demo.rotations[i]) : layers[piece.position[axis] + 1]);
        }
    }

    #uniform(name: string) {
        return this.#cube.uniform(name);
    }

    #setShape({ uniform }: Program, view: Quat, { axis, angles }: Shape) {
        const gl = this.#gl;
        gl.uniform4fv(uniform("body"), view);
        gl.uniform3fv(uniform("turnAxis"), axis);
        gl.uniform3fv(uniform("turnAngles"), angles);
    }

    #drawGround(view: Quat, shape: Shape) {
        const gl = this.#gl;
        const up = rotate(conjugate(this.#motion.outerOrientation), FACE_NORMALS.U);
        const reach = up.reduce((sum, part) => sum + Math.abs(part) * 1.5, 0);
        const flat = Math.max(0, (Math.max(...up.map(Math.abs)) - FLAT) / (1 - FLAT));
        if (flat === 0) return;
        gl.useProgram(this.#ground.program);
        gl.uniform1f(this.#ground.uniform("strength"), flat * flat * (3 - 2 * flat));
        this.#setShape(this.#ground, view, shape);
        gl.uniform1f(this.#ground.uniform("height"), reach + GROUND_GAP);
        gl.bindVertexArray(this.#groundArray);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.enable(gl.DEPTH_TEST);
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
