import { anchorHref, anchorId } from "$lib/anchor";
import { setOf } from "$lib/data/zbll";
import { noteOf } from "$lib/data/zbll-notes";

const inNote = (name: string) => `note ${name}`;
const inCards = (name: string) => `card ${name}`;

export const noteAnchor = (name: string) => anchorId(inNote(name));
export const cardAnchor = (name: string) => anchorId(inCards(name));

export function noteHref(name: string): string | undefined {
    const group = noteOf(name)?.group;
    return group && anchorHref(inNote(name), `?${new URLSearchParams({ set: setOf(group), group })}`);
}

export const cardHref = (name: string) => anchorHref(inCards(name));

export const pointsTo = (hash: string, anchor: string) => hash === `#${encodeURIComponent(anchor)}`;
