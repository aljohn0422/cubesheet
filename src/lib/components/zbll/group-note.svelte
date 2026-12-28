<script lang="ts">
    import { page } from "$app/state";
    import { anchorHref, anchorId } from "$lib/anchor";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { presentCase } from "$lib/case-presentation";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import CaseDialog from "$lib/components/cube/case-dialog.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import { setOf } from "$lib/data/zbll";
    import { noteOf } from "$lib/data/zbll-notes";
    import { placeOf, RIGHT_SIDE, type GroupNote } from "$lib/zbll/note";

    let { note }: { note: GroupNote } = $props();

    const PILL = "rounded-full border border-line bg-white px-2 text-xs font-medium leading-[1.375rem]";

    const cellTitle = (name: string) => `note ${name}`;

    function sourceHref(name: string) {
        const group = noteOf(name)?.group ?? "";
        return anchorHref(cellTitle(name), `?${new URLSearchParams({ set: setOf(group), group })}`);
    }
</script>

{#snippet link(text: string | undefined, place: string)}
    {#if text}
        <span class="pointer-events-none absolute z-10 {PILL} text-fg {place}">{text}</span>
    {/if}
{/snippet}

<section aria-label="筆記">
    <div class="ruled-frame">
        <div class="ruled-grid grid md:grid-cols-[5rem_repeat(3,minmax(0,1fr))]">
            {#each note.rows as row, r (row.says)}
                <div class="relative flex items-start justify-center bg-soft pt-8 max-md:hidden">
                    <CaseDiagram setup={presentCase(row.cases[0]).main.setup} stage="ll" size={56} only={RIGHT_SIDE} />
                    <span class="sr-only">{row.says}</span>
                </div>
                {#each row.cases as c, column (c.name)}
                    {@const line = presentCase(c).main}
                    {@const at = placeOf(note, r, column)}
                    {@const linked = !c.otherSide && page.url.hash === anchorHref(cellTitle(c.name))}
                    <div
                        id={c.otherSide ? undefined : anchorId(cellTitle(c.name))}
                        class="relative flex max-md:order-[var(--order)] {at.opens ? 'max-md:border-t-8 max-md:border-t-soft' : ''}"
                        style="--order: {at.order}"
                    >
                        <Dialog.Root>
                            <Dialog.Trigger
                                aria-label="{at.letter} {c.name}：{c.alg}"
                                class="absolute inset-0 transition-colors {at.memorise
                                    ? 'bg-brand-soft hover:bg-brand/25 active:bg-brand/40'
                                    : 'hover:bg-soft active:bg-mute'} {linked ? 'ring-2 ring-inset ring-brand-text' : ''}"
                            />
                            <div class="pointer-events-none relative flex w-full items-center gap-4 px-4 py-5 md:flex-col md:gap-2 md:px-1.5 md:text-center">
                                <CaseDiagram setup={line.setup} stage="ll" size={80} />
                                <div class="min-w-0">
                                    <p class="mb-0.5 flex items-center gap-2 text-sm font-semibold text-fg md:justify-center">
                                        <span class="min-w-6 rounded px-1.5 text-center font-bold {at.memorise ? 'bg-brand' : 'bg-mute'}">{at.letter}</span>
                                        {c.name}
                                        {#if at.from}
                                            <a
                                                href={sourceHref(at.from.name)}
                                                class="pointer-events-auto relative whitespace-nowrap {PILL} text-brand-text transition-colors after:absolute after:-inset-2.5 hover:bg-soft {at.inGroup ? 'max-md:hidden' : ''}"
                                                >{at.from.name} {at.from.relation}</a
                                            >
                                        {/if}
                                    </p>
                                    <p class="text-balance text-base leading-[1.625rem] md:text-sm md:leading-6"><AlgText alg={c.alg} /></p>
                                </div>
                            </div>
                            <CaseDialog title={c.name} {line} stage="ll" />
                        </Dialog.Root>
                        {@render link(at.next, "bottom-0 left-14 -translate-x-1/2 translate-y-1/2 md:hidden")}
                        {@render link(at.right, "right-0 top-12 translate-x-1/2 max-md:hidden")}
                        {@render link(at.below, "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 max-md:hidden")}
                    </div>
                {/each}
            {/each}
        </div>
    </div>
</section>
