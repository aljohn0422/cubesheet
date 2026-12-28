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
        tracker.feed(raw(hold), 0);
        tracker.calibrate(hold, true);
        expect(nearestHold(tracker.view)).toBe(findHold("D", "B"));
        const turned = multiply(fromAxisAngle([0, 1, 0], degrees(-90)), hold);
        tracker.feed(raw(turned), 1);
        expect(angleBetween(tracker.view, turned)).toBeLessThan(1e-6);
        expect(nearestHold(tracker.view)).toBe(findHold("D", "R"));
    });

    it("keeps the hold when there is no gyro", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        tracker.calibrate(findHold("F", "U").quat, true);
        expect(nearestHold(tracker.view)).toBe(findHold("F", "U"));
    });
});

describe("level", () => {
    const hold = findHold("D", "B").quat;
    const raw = (real: Quat, start = room) => multiply(conjugate(start), real);
    const inHand = multiply(fromAxisAngle([1, 0, 0], degrees(-28)), fromAxisAngle([0, 1, 0], degrees(12)));

    function layFlat(tracker: ViewTracker, real: Quat, start: Quat, at: number) {
        tracker.feed(raw(real, start), at);
        tracker.feed(raw(real, start), at + 700);
        expect(tracker.rest(at + 700)).toBe(false);
        return tracker.rest(at + 1300);
    }

    it("is taken from the cube lying still after a tilted calibration", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        tracker.feed(raw(multiply(inHand, hold)), 0);
        tracker.calibrate(hold, true);
        tracker.feed(raw(hold), 100);
        expect(angleBetween(tracker.view, hold)).toBeGreaterThan(degrees(25));
        expect(layFlat(tracker, hold, room, 200)).toBe(true);
        expect(angleBetween(tracker.view, hold)).toBeLessThan(1e-6);
    });

    it("is kept by later calibrations in the hand, even if learned before the hold was known", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        layFlat(tracker, hold, room, 0);
        const tilted = multiply(fromAxisAngle([1, 0, 0], degrees(-28)), hold);
        tracker.feed(raw(tilted), 3000);
        tracker.calibrate(hold, true);
        expect(angleBetween(tracker.view, tilted)).toBeLessThan(degrees(0.1));
    });

    it("is not changed by a cube held still at an angle", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        layFlat(tracker, hold, room, 0);
        tracker.calibrate(hold, true);
        const tilted = multiply(fromAxisAngle([1, 0, 0], degrees(-20)), hold);
        expect(layFlat(tracker, tilted, room, 3000)).toBe(false);
        expect(angleBetween(tracker.view, tilted)).toBeLessThan(degrees(0.1));
    });

    it("lasts between connections only when it follows a sensor axis", () => {
        const steady = new ViewTracker(DEFAULT_MOUNT);
        layFlat(steady, hold, yaw, 0);
        steady.calibrate(hold, true);
        expect(steady.lastingLevel).toEqual([0, 1, 0]);
        const drifting = new ViewTracker(DEFAULT_MOUNT);
        layFlat(drifting, hold, room, 0);
        expect(drifting.lastingLevel).toBeNull();

        const later = new ViewTracker(DEFAULT_MOUNT);
        later.use(DEFAULT_MOUNT, [0, 1, 0]);
        const tilted = multiply(fromAxisAngle([1, 0, 0], degrees(-28)), hold);
        later.feed(raw(tilted, yaw), 0);
        later.calibrate(hold, true);
        expect(angleBetween(later.view, tilted)).toBeLessThan(degrees(0.1));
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
