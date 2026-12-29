import { describe, expect, it } from "vitest";
import { presentCase } from "$lib/case-presentation";
import { algSteps } from "$lib/cube/alg-steps";
import { findHold } from "$lib/cube/orientation";
import type { Stage } from "$lib/data/types";
import { everyCard } from "./catalog";
import { CaseAttempt } from "./goal";

const turnsOf = (alg: string, front: "B" | "R" | "F" | "L") =>
    algSteps(alg, findHold("D", front).quat).flatMap((step) =>
        [...step.needs].flatMap(([face, quarters]) =>
            Array.from({ length: Math.abs(quarters) }, () => face + (quarters < 0 ? "'" : "")),
        ),
    );

const lines = everyCard().map(({ ref, stage, line }) => ({ ...line, stage, name: `${ref.set} ${ref.name}` }));

const after = (setup: string, stage: Stage, alg: string, front: "B" | "R" | "F" | "L" = "B") => {
    const attempt = new CaseAttempt(setup, stage);
    for (const move of turnsOf(alg, front)) attempt.turn(move);
    return attempt.done;
};

describe("a smart cube turned from a case", () => {
    it("starts every case unfinished", () => {
        expect(lines.length).toBeGreaterThan(2000);
        expect(lines.filter((line) => new CaseAttempt(line.setup, line.stage).done).map((line) => line.name)).toEqual([]);
    });

    it("accepts every formula on the site, whichever side is in front", () => {
        const fronts = ["B", "R", "F", "L"] as const;
        const bad = lines.filter((line, i) => !after(line.setup, line.stage, line.alg, fronts[i % 4]));
        expect(bad.map((line) => `${line.name}: ${line.alg}`)).toEqual([]);
    });

    const sune = presentCase({ alg: "R U R' U R U2' R'" }).main;

    it("accepts another way to the same result, and a last layer that is still turned", () => {
        expect(after(sune.setup, "oll", "R U R' U R U2 R' U")).toBe(true);
        const mirrored = ["", "U", "U2", "U'"].map((first) => after(sune.setup, "oll", `${first} R' U2 R U R' U R`.trim()));
        expect(mirrored).toContain(true);
    });

    it("does not accept an unfinished or wrong formula", () => {
        expect(after(sune.setup, "oll", "R U R' U R U2'")).toBe(false);
        expect(after(sune.setup, "oll", "R U2' R' U' R U' R'")).toBe(false);
    });

    it("goes back to the case", () => {
        const attempt = new CaseAttempt(sune.setup, "oll");
        attempt.turn("R");
        attempt.restart();
        for (const move of turnsOf(sune.alg, "B")) attempt.turn(move);
        expect(attempt.done).toBe(true);
    });
});
