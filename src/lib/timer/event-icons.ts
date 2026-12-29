import { EVENTS, type EventId } from "./schema";

const files = import.meta.glob<string>("./event-icons/*.svg", { query: "?raw", import: "default", eager: true });

export const EVENT_ICON = Object.fromEntries(EVENTS.map((e) => [e, files[`./event-icons/${e}.svg`]])) as Record<EventId, string>;
