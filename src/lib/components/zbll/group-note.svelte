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

    const PILL = "rounded-full border border-line bg-white px-1.5 text-[0.6875rem] font-medium leading-5 md:px-2 md:text-xs md:leading-[1.375rem]";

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

<section aria-label="筆記" class="max-md:-mx-3">
    <div class="ruled-frame">
        <div class="ruled-grid grid grid-cols-[2.5rem_repeat(3,minmax(0,1fr))] md:grid-cols-[5rem_repeat(3,minmax(0,1fr))]">
            {#each note.rows as row, r (row.says)}
                <div class="relative flex items-start justify-center bg-soft pt-6 max-md:[&>svg]:size-8 md:pt-8">
                    <CaseDiagram setup={presentCase(row.cases[0]).main.setup} stage="ll" size={56} only={RIGHT_SIDE} />
                    <span class="sr-only">{row.says}</span>
                </div>
                {#each row.cases as c, column (c.name)}
                    {@const line = presentCase(c).main}
                    {@const at = placeOf(note, r, column)}
                    {@const linked = !c.otherSide && page.url.hash === anchorHref(cellTitle(c.name))}
                    <div
                        id={c.otherSide ? undefined : anchorId(cellTitle(c.name))}
                        class="relative flex"
                    >
                        <Dialog.Root>
                            <Dialog.Trigger
                                aria-label="{at.letter} {c.name}：{c.alg}"
                                class="absolute inset-0 transition-colors {at.memorise
                                    ? 'bg-brand-soft hover:bg-brand/25 active:bg-brand/40'
                                    : 'hover:bg-soft active:bg-mute'} {linked ? 'ring-2 ring-inset ring-brand-text' : ''}"
                            />
                            <div class="pointer-events-none relative flex w-full flex-col items-center gap-2 px-1 py-4 text-center max-md:[&>svg]:size-[3.25rem] md:px-1.5 md:py-5">
                                <CaseDiagram setup={line.setup} stage="ll" size={80} />
                                <div class="min-w-0">
                                    <p class="mb-0.5 flex flex-wrap items-center justify-center gap-x-1.5 text-xs font-semibold leading-6 md:gap-x-2 md:text-sm {at.memorise ? 'text-brand-deep' : 'text-brand-text'}">
                                        <span class="min-w-5 rounded px-1 text-center font-bold text-fg leading-5 md:min-w-6 md:px-1.5 md:leading-6 {at.memorise ? 'bg-brand' : 'bg-mute'}">{at.letter}</span>
                                        {c.name}
                                        {#if at.from}
                                            <a
                                                href={sourceHref(at.from.name)}
                                                class="pointer-events-auto relative whitespace-nowrap {PILL} text-brand-text transition-colors after:absolute after:-inset-2.5 hover:bg-soft"
                                                >{at.from.name} {at.from.relation}</a
                                            >
                                        {/if}
                                    </p>
                                    <p class="text-balance text-xs leading-5 max-md:[&_.alg-group]:whitespace-normal md:mx-auto md:max-w-[12.5rem] md:text-sm md:leading-6"><AlgText alg={c.alg} /></p>
                                </div>
                            </div>
                            <CaseDialog title={c.name} {line} stage="ll" />
                        </Dialog.Root>
                        {@render link(at.right, "right-0 top-7 translate-x-1/2 md:top-12")}
                        {@render link(at.below, "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2")}
                    </div>
                {/each}
            {/each}
        </div>
    </div>
</section>
