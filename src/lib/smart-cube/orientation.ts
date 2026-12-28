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

const SETTLE = 0.25;

export class ViewTracker {
    #mount: Mount;
    #raw: Quat | null = null;
    #room: Quat | null = null;
    #hold: Quat = IDENTITY;

    constructor(mount: Mount) {
        this.#mount = mount;
    }

    get raw(): Quat | null {
        return this.#raw;
    }

    set mount(mount: Mount) {
        this.#mount = mount;
        this.#room = null;
        this.calibrate(IDENTITY, true);
    }

    feed(raw: Quat) {
        this.#raw = raw;
        if (!this.#room) this.calibrate(this.#hold, true);
    }

    calibrate(hold: Quat, fresh: boolean) {
        this.#hold = hold;
        if (!this.#raw) return;
        const room = normalize(multiply(hold, conjugate(poseOf(this.#raw, this.#mount))));
        this.#room = fresh || !this.#room ? room : blend(this.#room, room, SETTLE);
    }

    get view(): Quat {
        if (!this.#raw || !this.#room) return this.#hold;
        return normalize(multiply(this.#room, poseOf(this.#raw, this.#mount)));
    }
}
