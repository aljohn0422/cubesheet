import type { Thought } from "./eyes";
import { loadProgram, type Program } from "./program";

const loaded = loadProgram();
let order: Promise<unknown> = loaded;

function think(program: Program, thought: Thought) {
    if (thought.type === "begin") program.begin(thought.solve ? 1 : 0, thought.width, thought.height, thought.fps, thought.startsAt);
    else if (thought.type === "stickers") {
        program.write(thought.values);
        program.stickers(thought.number, thought.at, thought.values.length / 9);
    } else if (thought.type === "cancel") program.cancel();
    else self.postMessage({ ...JSON.parse(program.ask(thought.scramble)), solve: thought.solve });
}

self.onmessage = ({ ports: [eyes] }: MessageEvent) => {
    eyes.onmessage = ({ data }: MessageEvent<Thought>) => {
        order = order
            .then(async () => think(await loaded, data))
            .catch((error) => self.postMessage({ type: "failed", why: String(error), solve: "solve" in data ? data.solve : null }));
    };
};
