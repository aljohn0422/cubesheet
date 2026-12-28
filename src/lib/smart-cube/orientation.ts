export type Quat = [x: number, y: number, z: number, w: number];
export type Vec3 = [number, number, number];
export type Face = "U" | "R" | "F" | "D" | "L" | "B";

export const FACES: Face[] = ["U", "R", "F", "D", "L", "B"];
export const FACE_NORMALS: Record<Face, Vec3> = {
    U: [0, 1, 0],
    R: [1, 0, 0],
    F: [0, 0, 1],
    D: [0, -1, 0],
    L: [-1, 0, 0],
    B: [0, 0, -1],
};
export const IDENTITY: Quat = [0, 0, 0, 1];

export function multiply(a: Quat, b: Quat): Quat {
    const [ax, ay, az, aw] = a;
    const [bx, by, bz, bw] = b;
    return [
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    ];
}

export function conjugate([x, y, z, w]: Quat): Quat {
    return [-x, -y, -z, w];
}

export function normalize(q: Quat): Quat {
    const length = Math.hypot(...q) || 1;
    return q.map((part) => part / length) as Quat;
}

export function fromAxisAngle([x, y, z]: Vec3, radians: number): Quat {
    const s = Math.sin(radians / 2);
    return [x * s, y * s, z * s, Math.cos(radians / 2)];
}

export function rotate(q: Quat, [x, y, z]: Vec3): Vec3 {
    const [rx, ry, rz] = multiply(multiply(q, [x, y, z, 0]), conjugate(q));
    return [rx, ry, rz];
}

const dot = (a: Quat, b: Quat) => a.reduce((sum, part, i) => sum + part * b[i], 0);

export function angleBetween(a: Quat, b: Quat): number {
    return 2 * Math.acos(Math.min(1, Math.abs(dot(a, b))));
}

export function blend(from: Quat, to: Quat, amount: number): Quat {
    const sign = dot(from, to) < 0 ? -1 : 1;
    return normalize(from.map((part, i) => part + (sign * to[i] - part) * amount) as Quat);
}

function faceAt(v: Vec3): Face {
    return FACES.reduce((best, face) => {
        const score = (f: Face) => FACE_NORMALS[f].reduce((sum, part, i) => sum + part * v[i], 0);
        return score(face) > score(best) ? face : best;
    });
}

export interface Hold {
    up: Face;
    front: Face;
    quat: Quat;
    playerFace: Record<Face, Face>;
}

function allHolds(): Hold[] {
    const quarter = Math.PI / 2;
    const holds = new Map<string, Hold>();
    for (let x = 0; x < 4; x++) {
        for (let y = 0; y < 4; y++) {
            for (let z = 0; z < 4; z++) {
                const quat = normalize(
                    multiply(
                        multiply(fromAxisAngle([1, 0, 0], x * quarter), fromAxisAngle([0, 1, 0], y * quarter)),
                        fromAxisAngle([0, 0, 1], z * quarter),
                    ),
                );
                const { up, front } = facesToward(quat);
                if (holds.has(up + front)) continue;
                const playerFace = Object.fromEntries(
                    FACES.map((face) => [face, faceAt(rotate(quat, FACE_NORMALS[face]))]),
                ) as Record<Face, Face>;
                holds.set(up + front, { up, front, quat, playerFace });
            }
        }
    }
    return [...holds.values()];
}

function facesToward(quat: Quat): { up: Face; front: Face } {
    const inverse = conjugate(quat);
    return { up: faceAt(rotate(inverse, FACE_NORMALS.U)), front: faceAt(rotate(inverse, FACE_NORMALS.F)) };
}

export const HOLDS = allHolds();

export function findHold(up: Face, front: Face): Hold {
    const hold = HOLDS.find((h) => h.up === up && h.front === front);
    if (!hold) throw new Error(`No hold with ${up} up and ${front} in front`);
    return hold;
}

export function nearestHold(quat: Quat): Hold {
    return HOLDS.reduce((best, hold) => (angleBetween(hold.quat, quat) < angleBetween(best.quat, quat) ? hold : best));
}

export interface Mount {
    inverse: boolean;
    up: Face;
    front: Face;
}

export const DEFAULT_MOUNT: Mount = { inverse: false, up: "U", front: "F" };

export function parseMount(text: string | null): Mount | null {
    try {
        const value = JSON.parse(text ?? "null");
        if (typeof value?.inverse !== "boolean") return null;
        findHold(value.up, value.front);
        return { inverse: value.inverse, up: value.up, front: value.front };
    } catch {
        return null;
    }
}

function poseOf(raw: Quat, mount: Mount): Quat {
    return normalize(multiply(mount.inverse ? conjugate(raw) : raw, findHold(mount.up, mount.front).quat));
}

export const MOUNT_POSES: Hold[] = [findHold("U", "F"), findHold("U", "R"), findHold("R", "D"), findHold("R", "B")];

const CLEAR_FIT = (12 * Math.PI) / 180;
const WORST_FIT = (30 * Math.PI) / 180;

export function solveMount(samples: Quat[]): Mount | null {
    const pairs = samples.flatMap((_, i) => samples.slice(i + 1).map((_, j) => [i, i + 1 + j]));
    const fits = [false, true].map((inverse) =>
        HOLDS.map(({ up, front }) => {
            const mount = { inverse, up, front };
            const poses = samples.map((raw) => poseOf(raw, mount));
            const error = pairs.reduce((sum, [i, j]) => {
                const seen = multiply(conjugate(poses[i]), poses[j]);
                const expected = multiply(conjugate(MOUNT_POSES[i].quat), MOUNT_POSES[j].quat);
                return sum + angleBetween(seen, expected) / pairs.length;
            }, 0);
            return { mount, error };
        }).reduce((best, fit) => (fit.error < best.error ? fit : best)),
    );
    const clear = fits.find((fit) => fit.error < CLEAR_FIT);
    const best = clear ?? fits.reduce((a, b) => (b.error < a.error ? b : a));
    return best.error < WORST_FIT ? best.mount : null;
}

export function parseDirection(value: unknown): Vec3 | null {
    if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) return null;
    return Math.abs(Math.hypot(...value) - 1) < 0.01 ? (value as Vec3) : null;
}

const degrees = (n: number) => (n * Math.PI) / 180;
const UP = FACE_NORMALS.U;
const SETTLE = 0.25;
const STILL_ANGLE = degrees(0.4);
const STILL_MS = 1200;
const MOST_TILT = degrees(40);
const SAME_LEVEL = degrees(8);
const SQUARE_ON = degrees(20);
const AXIS_FIT = degrees(4);

function angleOf(a: Vec3, b: Vec3): number {
    return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
}

function arc(from: Vec3, to: Vec3): Quat {
    const [x, y, z, w] = multiply([...to, 0], [-from[0], -from[1], -from[2], 0]);
    return w > -0.9999 ? normalize([x, y, z, w + 1]) : fromAxisAngle(FACE_NORMALS.R, Math.PI);
}

export class ViewTracker {
    #mount: Mount;
    #raw: Quat | null = null;
    #room: Quat | null = null;
    #hold: Quat = IDENTITY;
    #level: Vec3 | null = null;
    #levelChoices: Vec3[] = [];
    #levelConfirmed = false;
    #anchor: Quat | null = null;
    #stillSince = 0;
    #rested = false;

    constructor(mount: Mount) {
        this.#mount = mount;
    }

    get raw(): Quat | null {
        return this.#raw;
    }

    get lastingLevel(): Vec3 | null {
        const axis = this.#levelConfirmed ? this.#nearestAxis() : null;
        return axis && angleOf(axis, this.#level!) < AXIS_FIT ? axis : null;
    }

    #nearestAxis(): Vec3 | null {
        return this.#level && FACE_NORMALS[faceAt(this.#level)];
    }

    use(mount: Mount, level: Vec3 | null) {
        this.#mount = mount;
        this.#level = level;
        this.#levelChoices = level ? Object.values(FACE_NORMALS) : [];
        this.#levelConfirmed = false;
        this.#room = null;
        this.#rested = false;
        this.calibrate(IDENTITY, true);
    }

    feed(raw: Quat, now: number) {
        this.#raw = raw;
        if (!this.#room) this.calibrate(this.#hold, true);
        if (this.#anchor && angleBetween(this.#anchor, raw) < STILL_ANGLE) return;
        this.#anchor = raw;
        this.#stillSince = now;
        this.#rested = false;
    }

    calibrate(hold: Quat, fresh: boolean) {
        this.#hold = hold;
        if (!this.#raw) return;
        const room = normalize(multiply(hold, conjugate(poseOf(this.#raw, this.#mount))));
        const tilt = (choice: Vec3) => angleOf(rotate(room, choice), UP);
        if (this.#level) this.#level = this.#levelChoices.reduce((a, b) => (tilt(b) < tilt(a) ? b : a));
        this.#room = this.#levelled(fresh || !this.#room ? room : blend(this.#room, room, SETTLE));
    }

    #levelled(room: Quat): Quat {
        if (!this.#level) return room;
        return normalize(multiply(arc(rotate(room, this.#level), UP), room));
    }

    rest(now: number): boolean {
        if (!this.#raw || !this.#room || this.#rested || now - this.#stillSince < STILL_MS) return false;
        this.#rested = true;
        const pose = poseOf(this.#raw, this.#mount);
        const top = FACE_NORMALS[nearestHold(this.view).up];
        const level = rotate(pose, top);
        const inHand = this.#levelConfirmed && angleOf(level, this.#level!) > SAME_LEVEL;
        if (inHand || angleOf(rotate(this.#room, level), UP) > MOST_TILT) return false;

        this.#level = level;
        this.#levelChoices = FACES.map((face) => rotate(pose, FACE_NORMALS[face]));
        this.#levelConfirmed = true;
        this.#room = this.#levelled(this.#room);
        const square = nearestHold(this.view).quat;
        if (angleBetween(square, this.view) < SQUARE_ON) {
            this.#room = normalize(multiply(square, conjugate(pose)));
        }
        return true;
    }

    get view(): Quat {
        if (!this.#raw || !this.#room) return this.#hold;
        return normalize(multiply(this.#room, poseOf(this.#raw, this.#mount)));
    }
}
