import { EVENTS, type EventId } from "./schema";

const ALIKE: readonly (readonly EventId[])[] = [
    ["333", "333oh", "333bf"],
    ["333bf", "333", "333oh"],
    ["333oh", "333", "333bf"],
    ["444", "444bf"],
    ["444bf", "444"],
    ["555", "555bf"],
    ["555bf", "555"],
    ["666", "777"],
    ["777", "666"],
    ["pyram", "skewb"],
    ["skewb", "pyram"],
];

export function alikeEvents(event: EventId): readonly EventId[] {
    return ALIKE.find(([first]) => first === event) ?? [event];
}

export function scrambleEvent(scramble: string): EventId | null {
    const moves = scramble.replaceAll("’", "'").trim().split(/\s+/).filter(Boolean);
    const count = moves.length;
    if (count === 0) return null;
    const every = (shape: RegExp) => moves.every((m) => shape.test(m));
    const some = (shape: RegExp) => moves.some((m) => shape.test(m));

    if (scramble.includes("/")) return "sq1";
    if (some(/^[RD](\+\+|--)$/)) return "minx";
    if (some(/^(UR|DR|DL|UL|ALL|[URDL])\d[+-]$/)) return "clock";
    if (some(/^(BR|BL)'?$/)) return "fto";
    if (every(/^[ULRBulrb]'?$/)) return some(/^[ulrb]/) ? "pyram" : "skewb";
    if (!every(/^(3?[RLUDFB]w?|[xyz])[2']?$/)) return null;
    if (some(/^3/)) return count > 90 ? "777" : count > 70 ? "666" : "555bf";
    if (some(/w/)) {
        if (count <= 30) return "333bf";
        if (some(/^[xyz]/)) return "444bf";
        return some(/^[LDB]w/) ? "555" : "444";
    }
    return count <= 13 && every(/^[RUF]/) ? "222" : "333";
}

function eventInName(name: string): EventId[] {
    if (/bld|blind|\bbf\b|盲/i.test(name)) return ["333bf", "444bf", "555bf"];
    if (/\boh\b|one.?hand|單手/i.test(name)) return ["333oh"];
    return [];
}

export function namedEvent(event: EventId, name: string): EventId {
    const alike = alikeEvents(event);
    return eventInName(name).find((named) => alike.includes(named)) ?? event;
}

export function eventsLike(scrambles: readonly string[], name = ""): readonly EventId[] {
    const votes = new Map<EventId, number>();
    for (const scramble of scrambles) {
        const event = scrambleEvent(scramble);
        if (event) votes.set(event, (votes.get(event) ?? 0) + 1);
    }
    const [best] = [...votes].sort((a, b) => b[1] - a[1]);
    if (!best) return EVENTS;
    return alikeEvents(namedEvent(best[0], name));
}
