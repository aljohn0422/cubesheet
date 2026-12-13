export const HOLD_MS = 500;

export type Phase =
    | { name: "rest" }
    | { name: "holding"; since: number }
    | { name: "ready" }
    | { name: "running"; start: number }
    | { name: "stopping" };

export type Input =
    | { type: "press"; at: number }
    | { type: "release"; at: number }
    | { type: "tick"; at: number }
    | { type: "cancel" };

export interface Step {
    phase: Phase;
    finished?: number;
}

export const REST: Phase = { name: "rest" };

export function step(phase: Phase, input: Input): Step {
    if (input.type === "cancel") return phase.name === "holding" || phase.name === "ready" ? { phase: REST } : { phase };
    switch (phase.name) {
        case "rest":
            return input.type === "press" ? { phase: { name: "holding", since: input.at } } : { phase };
        case "holding":
            if (input.type === "release")
                return { phase: input.at - phase.since >= HOLD_MS ? { name: "running", start: input.at } : REST };
            if (input.at - phase.since >= HOLD_MS) return { phase: { name: "ready" } };
            return { phase };
        case "ready":
            return input.type === "release" ? { phase: { name: "running", start: input.at } } : { phase };
        case "running":
            if (input.type !== "press") return { phase };
            return { phase: { name: "stopping" }, finished: Math.max(1, Math.round(input.at - phase.start)) };
        case "stopping":
            return input.type === "release" ? { phase: REST } : { phase };
    }
}

export function elapsed(phase: Phase, now: number): number {
    return phase.name === "running" ? Math.max(0, now - phase.start) : 0;
}
