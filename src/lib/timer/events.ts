import { EVENTS, type EventId } from "./schema";

export const EVENT_NAME: Record<EventId, string> = {
    "333": "3x3x3 Cube",
    "222": "2x2x2 Cube",
    "444": "4x4x4 Cube",
    "555": "5x5x5 Cube",
    "666": "6x6x6 Cube",
    "777": "7x7x7 Cube",
    "333bf": "3x3x3 Blindfolded",
    "333oh": "3x3x3 One-Handed",
    clock: "Clock",
    minx: "Megaminx",
    pyram: "Pyraminx",
    skewb: "Skewb",
    sq1: "Square-1",
    "444bf": "4x4x4 Blindfolded",
    "555bf": "5x5x5 Blindfolded",
    fto: "Face Turning Octahedron",
};

export const EVENT_SHORT: Record<EventId, string> = {
    "333": "3x3",
    "222": "2x2",
    "444": "4x4",
    "555": "5x5",
    "666": "6x6",
    "777": "7x7",
    "333bf": "3BLD",
    "333oh": "3x3 OH",
    clock: "Clock",
    minx: "Megaminx",
    pyram: "Pyraminx",
    skewb: "Skewb",
    sq1: "Square-1",
    "444bf": "4BLD",
    "555bf": "5BLD",
    fto: "FTO",
};

const BLIND: readonly EventId[] = ["333bf", "444bf", "555bf"];

export function hasInspection(event: EventId): boolean {
    return !BLIND.includes(event);
}

export function eventOf(text: string | null): EventId | null {
    return EVENTS.find((e) => e === text) ?? null;
}

const MEGAMINX_ROOM = Array(7).fill("R++ D++ R++ D++ R++ D++ R++ D++ R++ D++ U'").join("\n");

const ROOM: Partial<Record<EventId, string>> = {
    "444": "Rw2 ".repeat(36),
    "555": "Rw2 ".repeat(48),
    "666": "Rw2 ".repeat(72),
    "777": "Rw2 ".repeat(93),
    "444bf": "Rw2 ".repeat(37),
    "555bf": "Rw2 ".repeat(53),
    fto: "BR ".repeat(23),
    minx: MEGAMINX_ROOM,
    sq1: "(-3,0)/ ".repeat(13),
};

export function scrambleRoom(event: EventId): string {
    return (ROOM[event] ?? "R2 ".repeat(20)).trimEnd();
}

const WORD_JOINER = "\u2060";

export function unbroken(scramble: string): string {
    return scramble.replaceAll("--", `-${WORD_JOINER}-`);
}

const CSTIMER: Record<string, EventId> = {
    "333": "333",
    "333ft": "333",
    "333o": "333",
    "333oh": "333oh",
    "333ni": "333bf",
    "222so": "222",
    "444wca": "444",
    "555wca": "555",
    "666wca": "666",
    "777wca": "777",
    "444bld": "444bf",
    "555bld": "555bf",
    mgmp: "minx",
    pyrso: "pyram",
    skbso: "skewb",
    sqrs: "sq1",
    clkwca: "clock",
    ftoso: "fto",
};

export function csTimerEvent(type: string): EventId | null {
    return Object.hasOwn(CSTIMER, type) ? CSTIMER[type] : null;
}
