import { describe, expect, it } from "vitest";
import { navGroups } from "./nav";

const chapters = navGroups.slice(0, -1).flatMap((group) => group.items);

describe("home page", () => {
    it.each(chapters.map((chapter) => [chapter.title, chapter] as const))("can draw and link %s", (_, chapter) => {
        expect(chapter.cube).toBeDefined();
        expect(chapter.note).toBeTruthy();
        expect(chapter.url ?? chapter.leadsTo).toBeTruthy();
    });
});
