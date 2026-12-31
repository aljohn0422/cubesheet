<script lang="ts">
    import { page } from "$app/state";
    import { presentCase } from "$lib/case-presentation";
    import AddMark from "$lib/components/cards/add-mark.svelte";
    import CaseTrigger from "$lib/components/cards/case-trigger.svelte";
    import PickFrame from "$lib/components/cards/pick-frame.svelte";
    import { picking } from "$lib/cards/picking.svelte";
    import { cards } from "$lib/cards/store.svelte";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import CaseDialog from "$lib/components/cube/case-dialog.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import { cardHref, noteAnchor, noteHref, pointsTo } from "$lib/zbll/links";
    import { placeOf, ROW_HEAD, type GroupNote } from "$lib/zbll/note";

    let { note }: { note: GroupNote } = $props();

    let dialog: CaseDialog;

    const PILL = "rounded-full border border-line bg-white px-1.5 text-[0.6875rem] font-medium leading-5 md:px-2 md:text-xs md:leading-[1.375rem]";
</script>

{#snippet link(text: string | undefined, place: string)}
    {#if text}
        <span class="pointer-events-none absolute z-40 {PILL} text-fg {place}">{text}</span>
    {/if}
{/snippet}

<section aria-label="筆記" class="max-md:-mx-3">
    <div class="ruled-frame">
        <div class="ruled-grid grid grid-cols-[2.5rem_repeat(3,minmax(0,1fr))] md:grid-cols-[5rem_repeat(3,minmax(0,1fr))]">
            {#each note.rows as row, r (row.says)}
                <div class="relative flex items-start justify-center bg-mute pt-[3.25rem] max-md:[&>svg]:size-8 md:pt-[3.375rem] roomy:!pt-[4.125rem] roomy:[&>svg]:size-16">
                    <CaseDiagram setup={presentCase(row.cases[0]).main.setup} stage="ll" size={56} only={ROW_HEAD} />
                    <span class="sr-only">{row.says}</span>
                </div>
                {#each row.cases as c, column (c.name)}
                    {@const line = presentCase(c).main}
                    {@const card = { set: "zbll" as const, name: c.name, alg: line.alg }}
                    {@const at = placeOf(note, r, column)}
                    {@const linked = !c.otherSide && pointsTo(page.url.hash, noteAnchor(c.name))}
                    <div
                        id={c.otherSide ? undefined : noteAnchor(c.name)}
                        class="group/pick relative flex"
                    >
                        <CaseTrigger
                            {card}
                            onopen={() => dialog.show({ title: c.name, line })}
                            label="{at.letter} {c.name}：{c.alg}"
                            class="absolute inset-0 transition-colors {at.memorise
                                ? 'hover:bg-soft active:bg-mute'
                                : 'bg-soft hover:bg-mute active:bg-divider'} {linked ? 'ring-2 ring-inset ring-brand-text' : ''}"
                        />
                        <div class="pointer-events-none relative flex w-full flex-col items-center gap-1 px-1 pb-4 pt-3.5 text-center max-md:[&>svg]:size-[3.25rem] md:px-1.5 roomy:gap-1.5 roomy:py-5 roomy:[&>svg]:size-24">
                            <p
                                class="flex items-center gap-x-1.5 {picking.on ? 'max-md:self-end max-md:pr-1' : ''} text-xs font-semibold leading-6 text-brand-text md:gap-x-2 md:text-sm roomy:!text-base roomy:!leading-6"
                            >
                                <span class="min-w-5 rounded px-1 text-center font-bold leading-5 text-fg md:min-w-6 md:px-1.5 md:leading-6 {at.memorise ? 'bg-brand' : 'bg-divider'}">{at.letter}</span>
                                {#if picking.on}
                                    {c.name}
                                {:else}
                                    <a
                                        href={cardHref(c.name)}
                                        class="pointer-events-auto relative whitespace-nowrap underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-2.5 hover:underline"
                                        aria-label="{c.name}：到下面的公式"
                                        >{c.name}</a
                                    >
                                {/if}
                            </p>
                            <CaseDiagram setup={line.setup} stage="ll" size={80} />
                            {#if at.from}
                                <a
                                    href={noteHref(at.from.name)}
                                    class="pointer-events-auto relative whitespace-nowrap {PILL} text-brand-text transition-colors after:absolute after:-inset-2.5 hover:bg-soft roomy:absolute roomy:right-3 roomy:top-5"
                                    >{at.from.name} {at.from.relation}</a
                                >
                            {/if}
                            <p class="text-balance text-xs leading-5 max-md:[&_.alg-group]:whitespace-normal md:max-w-[12.5rem] md:text-sm md:leading-6 roomy:!max-w-[15rem] roomy:!text-base roomy:!leading-[1.625rem]"><AlgText alg={c.alg} /></p>
                        </div>
                        {#if picking.on}
                            <span class="pointer-events-none absolute left-[3px] top-3.5 max-md:origin-left max-md:scale-75 md:left-3 roomy:top-5"><AddMark added={cards.holdsFormula(card)} /></span>
                            <PickFrame held={cards.holdsFormula(card)} />
                        {/if}
                        {@render link(at.right, "right-0 top-[3.625rem] translate-x-1/2 md:top-[4.375rem] roomy:!top-[5.375rem]")}
                        {@render link(at.below, "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2")}
                    </div>
                {/each}
            {/each}
        </div>
    </div>
    <CaseDialog bind:this={dialog} stage="ll" />
</section>
