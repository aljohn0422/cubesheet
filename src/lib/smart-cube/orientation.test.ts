import { describe, expect, it } from "vitest";
import {
    angleBetween,
    conjugate,
    DEFAULT_MOUNT,
    findHold,
    fromAxisAngle,
    HOLDS,
    MOUNT_POSES,
    multiply,
    nearestHold,
    normalize,
    parseMount,
    solveMount,
    ViewTracker,
    type Quat,
} from "./orientation";

const degrees = (n: number) => (n * Math.PI) / 180;
const room = normalize([0.3, -0.5, 0.2, 0.7]);
const yaw = fromAxisAngle([0, 1, 0], degrees(37));

describe("holds", () => {
    it("lists all 24 and names each player face", () => {
        expect(HOLDS).toHaveLength(24);
        const yellowBlue = findHold("D", "B");
        expect(yellowBlue.playerFace).toEqual({ U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" });
        expect(findHold("U", "R").playerFace).toMatchObject({ R: "F", F: "L", B: "R" });
    });
});

describe("view", () => {
    it("shows the calibrated hold, then follows the whole cube turning", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        const hold = findHold("D", "B").quat;
        const raw = (view: Quat) => multiply(conjugate(room), view);
        tracker.feed(raw(hold));
        tracker.calibrate(hold, true);
        expect(nearestHold(tracker.view)).toBe(findHold("D", "B"));
        const turned = multiply(fromAxisAngle([0, 1, 0], degrees(-90)), hold);
        tracker.feed(raw(turned));
        expect(angleBetween(tracker.view, turned)).toBeLessThan(1e-6);
        expect(nearestHold(tracker.view)).toBe(findHold("D", "R"));
    });

    it("keeps the hold when there is no gyro", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        tracker.calibrate(findHold("F", "U").quat, true);
        expect(nearestHold(tracker.view)).toBe(findHold("F", "U"));
    });
});

describe("sensor mount", () => {
    const wobble = [
        [1, 0, 0, 5],
        [0, 1, 0, -6],
        [0, 0, 1, 5],
        [0, 1, 0, 4],
    ] as const;

    for (const [name, start] of Object.entries({ aligned: [0, 0, 0, 1] as Quat, yawed: yaw, tilted: room })) {
        it(`is found from the four poses for every mounting (${name} room)`, () => {
            for (const inverse of [false, true]) {
                for (const { up, front, quat } of HOLDS) {
                    const samples = MOUNT_POSES.map((pose, i) => {
                        const [x, y, z, n] = wobble[i];
                        const held = multiply(fromAxisAngle([x, y, z], degrees(n)), pose.quat);
                        const raw = multiply(multiply(conjugate(start), held), conjugate(quat));
                        return inverse ? conjugate(raw) : raw;
                    });
                    expect(solveMount(samples)).toEqual({ inverse, up, front });
                }
            }
        });
    }

    it("refuses poses that do not match", () => {
        expect(solveMount([room, room, room, room])).toBeNull();
    });

    it("ignores broken saved settings", () => {
        expect(parseMount(null)).toBeNull();
        expect(parseMount("{")).toBeNull();
        expect(parseMount('{"inverse":false,"up":"U","front":"D"}')).toBeNull();
        expect(parseMount(JSON.stringify(DEFAULT_MOUNT))).toEqual(DEFAULT_MOUNT);
    });
});
