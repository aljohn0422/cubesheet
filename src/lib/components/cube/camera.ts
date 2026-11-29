import type { TwistyPlayer } from "cubing/twisty";

const INERTIA_MS = 600;

export function rememberCamera(player: TwistyPlayer) {
    const scene = player.experimentalModel.twistySceneModel;
    const initial = scene.orbitCoordinates.get();
    let inertiaEnds = 0;
    let latest = 0;
    player.addEventListener("pointerdown", () => latest++);
    player.addEventListener("pointerup", () => (inertiaEnds = performance.now() + INERTIA_MS));
    return async () => {
        const mine = ++latest;
        const home = await initial;
        const hold = () => {
            if (mine !== latest) return;
            scene.orbitCoordinatesRequest.set(home);
            if (performance.now() < inertiaEnds) requestAnimationFrame(hold);
        };
        hold();
    };
}
