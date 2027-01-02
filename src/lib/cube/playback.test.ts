import { describe, expect, it } from "vitest";
import { stickersAfter } from "./cube-state";
import { PIECES } from "./cube-geometry";
import { Playback } from "./playback.svelte";
import { FACE_NORMALS, FACES, rotate } from "./orientation";

const ALG = "R U2 r' x";

function loaded(alg = ALG) {
    const playback = new Playback();
    playback.load("x2", alg);
    playback.tick(0);
    let now = 0;
    const run = (ms: number) => {
        for (const end = now + ms; now < end; ) playback.tick((now += 10));
    };
    return { playback, run };
}

const ends = (playback: Playback) => [playback.atStart, playback.atEnd];

function topColors(playback: Playback) {
    const { rotations } = playback.pose;
    return PIECES.flatMap((piece, i) =>
        FACES.flatMap((face, f) =>
            piece.facelets[f] !== null && rotate(rotations[i], FACE_NORMALS[face])[1] > 0.9 ? [face] : [],
        ),
    ).toSorted();
}
const topAfter = (alg: string) =>
    stickersAfter(alg)
        .slice(0, 9)
        .map((from) => FACES[Math.floor(from / 9)])
        .toSorted();

describe("Playback", () => {
    it("plays to the end, a half turn taking longer, and then stops by itself", () => {
        const { playback, run } = loaded("R U2");
        playback.toggle();
        run(1200);
        expect([playback.move, playback.playing]).toEqual([1, true]);
        run(1200);
        expect(playback.atEnd).toBe(false);
        run(200);
        expect([playback.atEnd, playback.playing]).toEqual([true, false]);
    });

    it("keeps the pace it is given, pauses included, and ends with the time", () => {
        const playback = new Playback();
        playback.load("", "R U2 F", { times: [0.5, 2, 2], total: 3 });
        playback.tick(0);
        let now = 0;
        const until = (ms: number) => {
            while (now < ms) playback.tick((now += 10));
        };
        playback.toggle();
        until(400);
        expect(playback.pose.shape.angles.some(Boolean)).toBe(true);
        until(1500);
        expect([playback.move, playback.pose.shape.angles.some(Boolean)]).toEqual([1, false]);
        playback.toggle();
        now += 5000;
        playback.tick(now);
        expect(playback.time).toBeCloseTo(1.5);
        playback.toggle();
        until(7010);
        expect([playback.atEnd, playback.playing]).toEqual([true, true]);
        until(8010);
        expect([playback.playing, playback.time]).toEqual([false, 3]);
        playback.goTo(1);
        expect(playback.time).toBeCloseTo(1.77);
        playback.speed = 0.5;
        playback.toggle();
        until(now + 200);
        expect(playback.time).toBeCloseTo(1.87);
        playback.reset();
        expect(playback.time).toBe(0);
    });

    it("turns U2' and U'2 against the clock, and U2 with it", () => {
        const halfway = (alg: string) => {
            const { playback, run } = loaded(alg);
            playback.toggle();
            run(750);
            return Math.sign(playback.pose.shape.angles[2]);
        };
        expect(["U", "U2", "U'", "U2'", "U'2"].map(halfway)).toEqual([-1, -1, 1, 1, 1]);
        const { playback } = loaded("U2'");
        playback.finish();
        expect(topColors(playback)).toEqual(topAfter("x2 U2"));
    });

    it("pauses where it is, and goes on from there", () => {
        const { playback, run } = loaded();
        playback.toggle();
        run(500);
        playback.toggle();
        const held = playback.pose.shape.angles;
        run(3000);
        expect(playback.pose.shape.angles).toEqual(held);
        expect([playback.playing, ...ends(playback)]).toEqual([false, false, false]);
        playback.toggle();
        run(600);
        expect(playback.move).toBe(1);
    });

    it("does not stop between moves while playing, but comes to rest after a single step", () => {
        const speeds = (play: (playback: Playback) => void) => {
            const { playback, run } = loaded("R U R'");
            play(playback);
            const angle = () => playback.move + Math.abs(playback.pose.shape.angles[2]) / (Math.PI / 2);
            return Array.from({ length: 20 }, () => {
                const before = angle();
                run(50);
                return (angle() - before) * 20;
            });
        };
        const playing = speeds((playback) => playback.toggle());
        const stepping = speeds((playback) => playback.step(1));
        expect(playing[0]).toBeLessThan(0.2);
        expect(playing[19]).toBeGreaterThan(0.5);
        expect(stepping[19]).toBeLessThan(0.2);
        expect(Math.max(...playing)).toBeLessThan(1.6);
    });

    it("never jumps, also when steps are pressed or turned back halfway", () => {
        const { playback, run } = loaded("R U R' U' R U R'");
        const turned = () => playback.pose.rotations.flat();
        playback.toggle();
        let last = turned();
        for (let i = 0; i < 600; i++) {
            if (i === 130) playback.toggle();
            if (i === 150) playback.step(-1);
            if (i === 170) playback.step(1);
            if (i === 175) playback.step(1);
            if (i === 350) playback.toggle();
            run(10);
            const now = turned();
            expect(Math.max(...now.map((part, n) => Math.abs(part - last[n])))).toBeLessThan(0.03);
            last = now;
        }
    });

    it("starts over when played at the end", () => {
        const { playback, run } = loaded();
        playback.finish();
        playback.toggle();
        expect([playback.atStart, playback.playing]).toEqual([true, true]);
        run(1100);
        expect(playback.move).toBe(1);
    });

    it("steps one move at a time, and counts quick presses", () => {
        const { playback, run } = loaded();
        playback.step(1);
        run(5000);
        expect([playback.move, playback.playing]).toEqual([1, false]);
        playback.step(1);
        run(100);
        playback.step(1);
        run(5000);
        expect(playback.move).toBe(3);
        playback.step(-1);
        run(5000);
        expect(playback.move).toBe(2);
    });

    it("ignores a step past either end, and an empty alg", () => {
        const { playback, run } = loaded();
        playback.step(-1);
        run(2000);
        expect(ends(playback)).toEqual([true, false]);
        playback.finish();
        playback.step(1);
        run(2000);
        expect(ends(playback)).toEqual([false, true]);
        const still = loaded("");
        still.playback.toggle();
        still.run(100);
        expect([still.playback.playing, ...ends(still.playback)]).toEqual([false, true, true]);
    });

    it("shows the same cube as the diagrams after each move", () => {
        const { playback } = loaded();
        ALG.split(" ").forEach((_, i, moves) => {
            playback.goTo(i + 1);
            expect(topColors(playback)).toEqual(topAfter(`x2 ${moves.slice(0, i + 1).join(" ")}`));
        });
    });

    it("turns with a drag, not past looking straight down, and comes back on reset", () => {
        const { playback } = loaded();
        const home = playback.pose.orbit;
        playback.drag(80, 1000);
        const high = playback.pose.orbit;
        expect(high).not.toEqual(home);
        playback.drag(0, 1000);
        expect(playback.pose.orbit).toEqual(high);
        playback.reset();
        expect(playback.pose.orbit).toEqual(home);
    });
});
