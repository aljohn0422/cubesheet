export type OutlineEntry = { id: string; title: string; count?: string };

export const outline = $state({ entries: [] as OutlineEntry[], activeId: undefined as string | undefined });

let sections: HTMLElement[] = [];

export function collectOutline() {
    sections = [...document.querySelectorAll<HTMLElement>("main section[data-outline]")];
    outline.entries = sections.map((section) => ({
        id: section.id,
        title: section.dataset.outline ?? "",
        count: section.dataset.count,
    }));
    updateActive();
}

function updateActive() {
    const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    let current: string | undefined = sections[0]?.id;
    for (const section of sections) {
        if (section.getBoundingClientRect().top > offset + 1) break;
        current = section.id;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = sections.at(-1)?.id;
    outline.activeId = current;
}

export function trackOutline() {
    let frame = 0;
    const schedule = () => {
        if (!frame) frame = requestAnimationFrame(() => ((frame = 0), updateActive()));
    };
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
    };
}
