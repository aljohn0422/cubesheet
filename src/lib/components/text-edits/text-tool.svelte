<script lang="ts">
    import { ListChecks, X } from "lucide-svelte";
    import { page } from "$app/state";
    import { clearPreview, showPreview, spotAt, TOOL } from "$lib/text-edits/page-text";
    import { textEdits } from "$lib/text-edits/store.svelte";
    import EditForm from "./edit-form.svelte";
    import EditList from "./edit-list.svelte";

    let pointing = $state(true);
    let root = $state<HTMLElement>();
    let form: EditForm;
    let list: EditList;

    const modes = [
        { label: "修改", value: true },
        { label: "瀏覽", value: false },
    ];

    const inTool = (event: Event) => event.target instanceof Element && event.target.closest(TOOL) !== null;

    function holdBack(event: Event) {
        if (pointing || inTool(event)) event.stopPropagation();
    }

    function holdKeys(event: KeyboardEvent) {
        if (!pointing || inTool(event) || event.key === "Tab") return;
        event.stopPropagation();
        if (event.key === "Escape") pointing = false;
    }

    function pick(event: MouseEvent) {
        if (!pointing || inTool(event)) return;
        event.preventDefault();
        event.stopPropagation();
        const spot = spotAt(event.clientX, event.clientY);
        if (!spot) return;
        const { pathname, search } = page.url;
        form.show(textEdits.at(spot) ?? { ...spot, url: pathname + search, revised: spot.original });
    }

    $effect(() => {
        document.documentElement.toggleAttribute("data-text-pointing", pointing);
        return () => document.documentElement.removeAttribute("data-text-pointing");
    });

    $effect(() => {
        const { edits } = textEdits;
        void page.url.pathname;
        let frame = 0;
        const redraw = () => {
            frame ||= requestAnimationFrame(() => {
                frame = 0;
                showPreview(edits);
            });
        };
        const watcher = new MutationObserver((changes) => {
            if (changes.some(({ target }) => !root?.contains(target))) redraw();
        });
        redraw();
        watcher.observe(document.body, { childList: true, characterData: true, subtree: true });
        return () => {
            watcher.disconnect();
            cancelAnimationFrame(frame);
            clearPreview();
        };
    });

    $effect(() => {
        const keepInside = (event: Event) => event.stopPropagation();
        const kinds = ["keydown", "keyup", "paste"];
        const box = root;
        for (const kind of kinds) box?.addEventListener(kind, keepInside);
        return () => {
            for (const kind of kinds) box?.removeEventListener(kind, keepInside);
        };
    });
</script>

<svelte:window
    onclickcapture={pick}
    onpointerdowncapture={holdBack}
    onpointerupcapture={holdBack}
    onmousedowncapture={holdBack}
    ontouchstartcapture={holdBack}
    onfocusincapture={(event) => inTool(event) && event.stopPropagation()}
    onkeydowncapture={holdKeys}
    onkeyupcapture={holdKeys}
/>

<div bind:this={root} data-text-tool class="font-sans text-base text-fg print:hidden">
    <div
        class="pointer-events-auto fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-[60] mx-auto flex w-max items-center gap-1 rounded-full border border-divider bg-white p-1.5 shadow-float"
        role="toolbar"
        aria-label="修改網頁文字"
    >
        {#each modes as { label, value } (label)}
            <button
                type="button"
                class="min-h-11 rounded-full px-4 text-sm font-semibold transition-colors {pointing === value ? 'bg-brand' : 'text-fg-2 hover:text-fg'}"
                aria-pressed={pointing === value}
                onclick={() => (pointing = value)}>{label}</button
            >
        {/each}
        <button
            type="button"
            class="ml-1 flex min-h-11 items-center gap-2 border-l border-divider pl-4 pr-2 text-sm font-semibold"
            onclick={() => list.show()}
        >
            <ListChecks class="size-4" aria-hidden="true" />
            清單
            <span class="tabular-nums" aria-live="polite">{textEdits.edits.length}</span>
        </button>
        <button
            type="button"
            class="grid size-11 place-items-center rounded-full text-fg-2 hover:text-fg"
            aria-label="結束修改"
            title="結束修改"
            onclick={() => textEdits.turn(false)}
        >
            <X class="size-5" aria-hidden="true" />
        </button>
    </div>

    <EditForm bind:this={form} />
    <EditList bind:this={list} onedit={(edit) => form.show(edit)} />
</div>
