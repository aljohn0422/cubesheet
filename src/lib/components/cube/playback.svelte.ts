import type { TwistyPlayer } from "cubing/twisty";

const INERTIA_MS = 600;

type PlayOptions = Parameters<TwistyPlayer["controller"]["animationController"]["play"]>[0];

function rememberCamera(player: TwistyPlayer) {
    const scene = player.experimentalModel.twistySceneModel;
    const initial = scene.orbitCoordinates.get();
    let inertiaEnds = 0;
    let latest = 0;
    const onDown = () => latest++;
    const onUp = () => (inertiaEnds = performance.now() + INERTIA_MS);
    player.addEventListener("pointerdown", onDown);
    player.addEventListener("pointerup", onUp);
    const reset = async () => {
        const mine = ++latest;
        const home = await initial;
        const hold = () => {
            if (mine !== latest) return;
            scene.orbitCoordinatesRequest.set(home);
            if (performance.now() < inertiaEnds) requestAnimationFrame(hold);
        };
        hold();
    };
    const forget = () => {
        latest++;
        player.removeEventListener("pointerdown", onDown);
        player.removeEventListener("pointerup", onUp);
    };
    return { reset, forget };
}

export class Playback {
    #playing = $state(false);
    #atStart = $state(true);
    #atEnd = $state(false);
    #player: TwistyPlayer | undefined;
    #resetCamera: () => void = () => {};

    get playing() {
        return this.#playing;
    }

    get atStart() {
        return this.#atStart;
    }

    get atEnd() {
        return this.#atEnd;
    }

    connect = (element: HTMLElement) => {
        const player = element as TwistyPlayer;
        this.#player = player;
        const camera = rememberCamera(player);
        this.#resetCamera = camera.reset;
        const model = player.experimentalModel;
        const onPlaying = (info: { playing: boolean; untilBoundary: string }) => {
            this.#playing = info.playing && info.untilBoundary === "entire-timeline";
        };
        const onTimeline = (info: { atStart: boolean; atEnd: boolean }) => {
            this.#atStart = info.atStart;
            this.#atEnd = info.atEnd;
        };
        model.playingInfo.addFreshListener(onPlaying);
        model.detailedTimelineInfo.addFreshListener(onTimeline);
        return {
            destroy: () => {
                model.playingInfo.removeFreshListener(onPlaying);
                model.detailedTimelineInfo.removeFreshListener(onTimeline);
                camera.forget();
                if (this.#player === player) {
                    this.#player = undefined;
                    this.#resetCamera = () => {};
                }
            },
        };
    };

    toggle() {
        const player = this.#player;
        if (!player) return;
        if (this.#playing) return player.pause();
        if (this.#atEnd) player.jumpToStart();
        player.play();
    }

    step(direction: 1 | -1) {
        const player = this.#player;
        if (!player) return;
        if (direction === 1 ? this.#atEnd : this.#atStart) return;
        player.controller.animationController.play({
            direction,
            untilBoundary: "move",
            autoSkipToOtherEndIfStartingAtBoundary: false,
        } as PlayOptions);
    }

    finish() {
        if (!this.#player || this.#atEnd) return;
        this.#player.pause();
        this.#player.jumpToEnd();
    }

    reset() {
        this.#player?.pause();
        this.#player?.jumpToStart();
        this.#resetCamera();
    }
}
