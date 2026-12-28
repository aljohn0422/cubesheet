import { describe, expect, it } from "vitest";
import {
    angleBetween,
    conjugate,
    DEFAULT_MOUNT,
    findHold,
    fromAxisAngle,
    IDENTITY,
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

    it("starts square again on a new connection", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        tracker.feed(room, 0);
        tracker.forget();
        tracker.use(DEFAULT_MOUNT);
        tracker.feed(yaw, 5000);
        expect(angleBetween(tracker.view, IDENTITY)).toBeLessThan(1e-6);
    });

    it("keeps the hold when there is no gyro", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        tracker.calibrate(findHold("F", "U").quat, true);
        expect(nearestHold(tracker.view)).toBe(findHold("F", "U"));
    });
});

describe("table and hand", () => {
    const hold = findHold("D", "B").quat;
    const raw = (real: Quat) => multiply(conjugate(room), real);
    const tip = (n: number) => fromAxisAngle([1, 0, 0], degrees(n));
    const inHand = multiply(multiply(tip(-28), fromAxisAngle([0, 1, 0], degrees(12))), hold);

    function calibratedInHand() {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        tracker.feed(raw(inHand), 0);
        tracker.calibrate(hold, true);
        return tracker;
    }

    function layStill(tracker: ViewTracker, real: Quat, at: number) {
        tracker.feed(raw(real), at);
        expect(tracker.rest(at + 700)).toBe(false);
        return tracker.rest(at + 1300);
    }

    const off = (tracker: ViewTracker, quat: Quat) => (angleBetween(tracker.view, quat) * 180) / Math.PI;

    it("shows the cube square on the table and square again in the hand", () => {
        const tracker = calibratedInHand();
        tracker.feed(raw(hold), 100);
        expect(off(tracker, hold)).toBeGreaterThan(25);
        expect(layStill(tracker, hold, 200)).toBe(true);
        expect(off(tracker, hold)).toBeLessThan(0.01);
        tracker.feed(raw(inHand), 3000);
        expect(off(tracker, hold)).toBeLessThan(0.01);
    });

    it("moves between the two without a jump", () => {
        const tracker = calibratedInHand();
        layStill(tracker, hold, 200);
        let before = tracker.view;
        for (let n = 1; n <= 56; n++) {
            tracker.feed(raw(multiply(multiply(tip(-n / 2), fromAxisAngle([0, 1, 0], degrees((n * 12) / 56))), hold)), 3000 + n * 20);
            expect(angleBetween(before, tracker.view)).toBeLessThan(degrees(4));
            before = tracker.view;
        }
        expect(off(tracker, hold)).toBeLessThan(0.01);
    });

    it("stays on the table while the cube is turned around there", () => {
        const tracker = calibratedInHand();
        layStill(tracker, hold, 200);
        const turned = multiply(fromAxisAngle([0, 1, 0], degrees(60)), hold);
        tracker.feed(raw(turned), 3000);
        expect(off(tracker, turned)).toBeLessThan(0.01);
    });

    it("stays on the table through a slice turn", () => {
        const tracker = calibratedInHand();
        layStill(tracker, hold, 200);
        for (let n = 0; n <= 90; n += 15) tracker.feed(raw(multiply(tip(n), hold)), 3000 + n * 1.5);
        expect(off(tracker, multiply(tip(90), hold))).toBeLessThan(0.01);
    });

    it("does not take a cube held still for one on the table", () => {
        const tracker = calibratedInHand();
        layStill(tracker, hold, 200);
        expect(layStill(tracker, inHand, 3000)).toBe(false);
        expect(off(tracker, hold)).toBeLessThan(0.01);
    });

    it("finds the right top even if the cube lay still before the hold was known", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        layStill(tracker, hold, 0);
        tracker.feed(raw(inHand), 3000);
        tracker.calibrate(hold, true);
        expect(layStill(tracker, hold, 4000)).toBe(true);
        expect(off(tracker, hold)).toBeLessThan(0.01);
    });

    it("follows a slow change in how the cube is held", () => {
        const tracker = calibratedInHand();
        const later = multiply(tip(-15), inHand);
        tracker.feed(raw(later), 100);
        for (let i = 1; i <= 40; i++) {
            tracker.followHand();
            tracker.settle(100 + i * 200);
        }
        expect(off(tracker, hold)).toBeLessThan(1);
    });
});

describe("following the hand", () => {
    it("waits until a slice turn is over", () => {
        const tracker = new ViewTracker(DEFAULT_MOUNT);
        const at = (n: number) => fromAxisAngle([1, 0, 0], degrees(n));
        let now = 0;
        tracker.feed(at(0), now);
        tracker.calibrate(IDENTITY, true);
        for (let time = 0; time < 30; time++) {
            for (let n = 0; n <= 90; n += 15) {
                tracker.feed(at(time * 90 + n), (now += 20));
                if (n === 75) tracker.followHand();
                tracker.settle(now);
            }
            for (let i = 0; i < 20; i++) tracker.feed(at(time * 90 + 90), (now += 20));
            tracker.settle(now);
        }
        expect(angleBetween(tracker.view, at(30 * 90))).toBeLessThan(degrees(0.1));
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
