import type { Penalty } from "./schema";

export const HOLD_MS = 300;
export const INSPECT_MS = 15_000;
export const INSPECT_DNF_MS = 17_000;

export type Phase =
    | { name: "rest" }
    | { name: "touched" }
    | { name: "inspecting"; from: number }
    | { name: "holding"; since: number; from?: number }
    | { name: "ready"; from?: number }
    | { name: "running"; start: number; penalty: Penalty }
    | { name: "stopping" };

export type Input =
    | { type: "press"; at: number; inspect?: boolean }
    | { type: "release"; at: number }
    | { type: "tick"; at: number }
    | { type: "cancel" }
    | { type: "abandon" };

export interface Step {
    phase: Phase;
    finished?: { timeMs: number; penalty: Penalty };
}

export const REST: Phase = { name: "rest" };

function back(from: number | undefined): Phase {
    return from === undefined ? REST : { name: "inspecting", from };
}

function start(at: number, from: number | undefined): Phase {
    return { name: "running", start: at, penalty: from === undefined ? "OK" : inspectionPenalty(at - from) };
}

export function step(phase: Phase, input: Input): Step {
    if (input.type === "abandon") return { phase: phase.name === "running" ? phase : REST };
    if (input.type === "cancel") {
        if (phase.name === "running" || phase.name === "inspecting") return { phase };
        return { phase: "from" in phase ? back(phase.from) : REST };
    }
    switch (phase.name) {
        case "rest":
            if (input.type !== "press") return { phase };
            return { phase: input.inspect ? { name: "touched" } : { name: "holding", since: input.at } };
        case "touched":
            return { phase: input.type === "release" ? { name: "inspecting", from: input.at } : phase };
        case "inspecting":
            return { phase: input.type === "press" ? { name: "holding", since: input.at, from: phase.from } : phase };
        case "holding":
            if (input.type === "release") return { phase: input.at - phase.since >= HOLD_MS ? start(input.at, phase.from) : back(phase.from) };
            if (input.at - phase.since >= HOLD_MS) return { phase: { name: "ready", from: phase.from } };
            return { phase };
        case "ready":
            return { phase: input.type === "release" ? start(input.at, phase.from) : phase };
        case "running":
            if (input.type !== "press") return { phase };
            return { phase: { name: "stopping" }, finished: { timeMs: Math.max(1, Math.round(input.at - phase.start)), penalty: phase.penalty } };
        case "stopping":
            return { phase: input.type === "release" ? REST : phase };
    }
}

export function elapsed(phase: Phase, now: number): number {
    return phase.name === "running" ? Math.max(0, now - phase.start) : 0;
}

export function inspectingSince(phase: Phase): number | null {
    return "from" in phase ? (phase.from ?? null) : null;
}

export function inspectionPenalty(ms: number): Penalty {
    if (ms <= INSPECT_MS) return "OK";
    return ms <= INSPECT_DNF_MS ? "+2" : "DNF";
}

export function inspectionText(ms: number): string {
    const penalty = inspectionPenalty(ms);
    return penalty === "OK" ? String(Math.max(1, Math.ceil((INSPECT_MS - ms) / 1000))) : penalty;
}
