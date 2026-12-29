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
                <div class="relative flex items-start justify-center bg-soft pt-[3.25rem] max-md:[&>svg]:size-8 md:pt-[3.375rem] roomy:!pt-[4.125rem] roomy:[&>svg]:size-16">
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
                            <div class="pointer-events-none relative flex w-full flex-col items-center gap-1 px-1 pb-4 pt-3.5 text-center max-md:[&>svg]:size-[3.25rem] md:px-1.5 roomy:gap-1.5 roomy:py-5 roomy:[&>svg]:size-24">
                                <p
                                    class="flex items-center gap-x-1.5 text-xs font-semibold leading-6 md:gap-x-2 md:text-sm roomy:!text-base roomy:!leading-6 {at.memorise
                                        ? 'text-brand-deep'
                                        : 'text-brand-text'}"
                                >
                                    <span class="min-w-5 rounded px-1 text-center font-bold leading-5 text-fg md:min-w-6 md:px-1.5 md:leading-6 {at.memorise ? 'bg-brand' : 'bg-mute'}">{at.letter}</span>
                                    {c.name}
                                </p>
                                <CaseDiagram setup={line.setup} stage="ll" size={80} />
                                {#if at.from}
                                    <a
                                        href={sourceHref(at.from.name)}
                                        class="pointer-events-auto relative whitespace-nowrap {PILL} text-brand-text transition-colors after:absolute after:-inset-2.5 hover:bg-soft roomy:absolute roomy:right-3 roomy:top-5"
                                        >{at.from.name} {at.from.relation}</a
                                    >
                                {/if}
                                <p class="text-balance text-xs leading-5 max-md:[&_.alg-group]:whitespace-normal md:max-w-[12.5rem] md:text-sm md:leading-6 roomy:!max-w-[15rem] roomy:!text-base roomy:!leading-[1.625rem]"><AlgText alg={c.alg} /></p>
                            </div>
                            <CaseDialog title={c.name} {line} stage="ll" />
                        </Dialog.Root>
                        {@render link(at.right, "right-0 top-[3.625rem] translate-x-1/2 md:top-[4.375rem] roomy:!top-[5.375rem]")}
                        {@render link(at.below, "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2")}
                    </div>
                {/each}
            {/each}
        </div>
    </div>
</section>
