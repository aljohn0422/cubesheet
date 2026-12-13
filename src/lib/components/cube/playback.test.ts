import { describe, expect, it } from "vitest";
import { Playback } from "./playback.svelte";

type PlayingInfo = { playing: boolean; untilBoundary: string };
type TimelineInfo = { atStart: boolean; atEnd: boolean };

const HOME = { latitude: 32, longitude: 24, distance: 6 };

function fakePlayer() {
    const playingListeners = new Set<(info: PlayingInfo) => void>();
    const timelineListeners = new Set<(info: TimelineInfo) => void>();
    const events = new EventTarget();
    const calls: unknown[] = [];
    const cameraRequests: unknown[] = [];
    const player = {
        experimentalModel: {
            playingInfo: {
                addFreshListener: (f: (info: PlayingInfo) => void) => playingListeners.add(f),
                removeFreshListener: (f: (info: PlayingInfo) => void) => playingListeners.delete(f),
            },
            detailedTimelineInfo: {
                addFreshListener: (f: (info: TimelineInfo) => void) => timelineListeners.add(f),
                removeFreshListener: (f: (info: TimelineInfo) => void) => timelineListeners.delete(f),
            },
            twistySceneModel: {
                orbitCoordinates: { get: async () => HOME },
                orbitCoordinatesRequest: { set: (coordinates: unknown) => cameraRequests.push(coordinates) },
            },
        },
        controller: { animationController: { play: (options: unknown) => calls.push(["animate", options]) } },
        play: () => calls.push("play"),
        pause: () => calls.push("pause"),
        jumpToStart: () => calls.push("jumpToStart"),
        jumpToEnd: () => calls.push("jumpToEnd"),
        addEventListener: events.addEventListener.bind(events),
        removeEventListener: events.removeEventListener.bind(events),
    };
    return {
        element: player as unknown as HTMLElement,
        calls,
        cameraRequests,
        playing: (info: PlayingInfo) => playingListeners.forEach((f) => f(info)),
        timeline: (info: TimelineInfo) => timelineListeners.forEach((f) => f(info)),
        listeners: () => playingListeners.size + timelineListeners.size,
    };
}

function connected() {
    const fake = fakePlayer();
    const playback = new Playback();
    const action = playback.connect(fake.element);
    return { fake, playback, action };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("Playback state", () => {
    it("counts only whole-timeline playback as playing, not a single step", () => {
        const { fake, playback } = connected();
        fake.playing({ playing: true, untilBoundary: "move" });
        expect(playback.playing).toBe(false);
        fake.playing({ playing: true, untilBoundary: "entire-timeline" });
        expect(playback.playing).toBe(true);
        fake.playing({ playing: false, untilBoundary: "entire-timeline" });
        expect(playback.playing).toBe(false);
    });

    it("follows the timeline ends", () => {
        const { fake, playback } = connected();
        expect([playback.atStart, playback.atEnd]).toEqual([true, false]);
        fake.timeline({ atStart: false, atEnd: true });
        expect([playback.atStart, playback.atEnd]).toEqual([false, true]);
    });
});

describe("Playback controls", () => {
    it("pauses when playing", () => {
        const { fake, playback } = connected();
        fake.playing({ playing: true, untilBoundary: "entire-timeline" });
        playback.toggle();
        expect(fake.calls).toEqual(["pause"]);
    });

    it("plays from the start when toggled at the end", () => {
        const { fake, playback } = connected();
        fake.timeline({ atStart: false, atEnd: true });
        playback.toggle();
        expect(fake.calls).toEqual(["jumpToStart", "play"]);
    });

    it("plays on during a single step instead of pausing it", () => {
        const { fake, playback } = connected();
        fake.timeline({ atStart: false, atEnd: false });
        fake.playing({ playing: true, untilBoundary: "move" });
        playback.toggle();
        expect(fake.calls).toEqual(["play"]);
    });

    it("steps one move without wrapping round at either end", () => {
        const { fake, playback } = connected();
        fake.timeline({ atStart: false, atEnd: false });
        playback.step(1);
        playback.step(-1);
        expect(fake.calls).toEqual([
            ["animate", { direction: 1, untilBoundary: "move", autoSkipToOtherEndIfStartingAtBoundary: false }],
            ["animate", { direction: -1, untilBoundary: "move", autoSkipToOtherEndIfStartingAtBoundary: false }],
        ]);
    });

    it("ignores a step past either end", () => {
        const { fake, playback } = connected();
        playback.step(-1);
        fake.timeline({ atStart: false, atEnd: true });
        playback.step(1);
        playback.finish();
        expect(fake.calls).toEqual([]);
    });

    it("jumps to the end", () => {
        const { fake, playback } = connected();
        playback.finish();
        expect(fake.calls).toEqual(["pause", "jumpToEnd"]);
    });

    it("resets to the start and puts the camera back", async () => {
        const { fake, playback } = connected();
        playback.reset();
        expect(fake.calls).toEqual(["pause", "jumpToStart"]);
        await settle();
        expect(fake.cameraRequests).toEqual([HOME]);
    });
});

describe("Playback lifecycle", () => {
    it("does nothing before a player is connected", () => {
        const playback = new Playback();
        expect(() => {
            playback.toggle();
            playback.step(1);
            playback.finish();
            playback.reset();
        }).not.toThrow();
    });

    it("lets go of the player when the element is removed", async () => {
        const { fake, playback, action } = connected();
        action.destroy();
        expect(fake.listeners()).toBe(0);
        playback.toggle();
        playback.reset();
        await settle();
        expect(fake.calls).toEqual([]);
        expect(fake.cameraRequests).toEqual([]);
    });
});
