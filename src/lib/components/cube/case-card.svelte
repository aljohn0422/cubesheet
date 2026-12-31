<script lang="ts">
    import MoveCount from "$lib/components/move-count.svelte";
    import { presentCase, type CaseLine } from "$lib/case-presentation";
    import AddMark from "$lib/components/cards/add-mark.svelte";
    import CaseTrigger from "$lib/components/cards/case-trigger.svelte";
    import PickFrame from "$lib/components/cards/pick-frame.svelte";
    import { picking } from "$lib/cards/picking.svelte";
    import { cards } from "$lib/cards/store.svelte";
    import type { SetId } from "$lib/cards/deck";
    import type { AlgCase, CaseLink, Stage } from "$lib/data/types";
    import AlgText from "./alg-text.svelte";
    import CaseDialog from "./case-dialog.svelte";
    import CaseDiagram from "./case-diagram.svelte";

    let {
        name,
        stage,
        arrow,
        rows = 1,
        set,
        link,
        ...item
    }: AlgCase & { stage?: Stage; rows?: number; set?: SetId; link?: CaseLink } = $props();

    const view = $derived(presentCase(item));
    const cardOf = (line: CaseLine) => set && { set, name, alg: line.alg };
    let dialog: CaseDialog;
    const open = (line: CaseLine, title = name) => dialog.show({ title, line });
    const diagramSize = $derived(stage === "ls" ? 92 : 80);
    const listed = $derived(rows > 1 || view.alternatives.length > 0);
</script>

{#snippet count(line: CaseLine)}
    {@const card = cardOf(line)}
    {#if picking.on && card}
        <span class="-my-1 shrink-0 self-center"><AddMark added={cards.holdsFormula(card)} /></span>
    {:else}
        <span class="shrink-0 text-xs font-normal tabular-nums text-fg-2"><MoveCount moves={line.moves} /></span>
    {/if}
{/snippet}

{#snippet formula(line: CaseLine)}
    <span class="mx-4 flex min-h-11 w-full items-baseline gap-3 py-2.5 {line === view.main ? '' : 'border-t border-mute'}">
        <span class="min-w-0 flex-1 text-balance text-sm leading-6"><AlgText alg={line.alg} /></span>
        {@render count(line)}
    </span>
{/snippet}

<div
    id={link?.id}
    class={listed
        ? "ruled-case group/pick relative isolate grid grid-rows-subgrid [grid-row:span_calc(var(--rows)+1)] roomy:grid-cols-[6rem_minmax(0,1fr)] roomy:[grid-row:span_var(--rows)]"
        : "group/pick relative flex flex-col"}
    style:--rows={listed ? rows : undefined}
>
    {#if listed}
        <CaseTrigger
            card={cardOf(view.main)}
            onopen={() => open(view.main)}
            class="peer absolute inset-0 z-10 focus-visible:-outline-offset-2"
            label="{name}：{view.main.alg}"
        />
        <span
            class="flex items-center gap-4 bg-soft px-4 py-3 transition-colors peer-hover:bg-mute roomy:row-span-full roomy:flex-col roomy:gap-1 roomy:px-2"
        >
            <CaseDiagram setup={view.main.setup} {stage} {arrow} size={diagramSize} />
            {#if link && !picking.on}
                <a
                    href={link.href}
                    class="relative z-20 text-base font-semibold leading-6 text-brand-text underline-offset-4 after:absolute after:-inset-x-3 after:-inset-y-2.5 hover:underline"
                    aria-label="{name}：{link.label}">{name}</a
                >
            {:else}
                <span class="text-base font-semibold leading-6 text-brand-text">{name}</span>
            {/if}
        </span>
        <span class="flex transition-colors peer-hover:bg-soft peer-active:bg-mute roomy:col-start-2">{@render formula(view.main)}</span>
    {:else}
        <CaseTrigger
            card={cardOf(view.main)}
            onopen={() => open(view.main)}
            class="flex w-full flex-1 items-start gap-4 p-4 text-left transition-colors hover:bg-soft active:bg-mute"
        >
            <CaseDiagram setup={view.main.setup} {stage} {arrow} size={diagramSize} />
            <div class="min-w-0 flex-1">
                <p class="flex items-baseline justify-between gap-3 text-base font-semibold leading-6 text-brand-text">
                    {name}
                    {@render count(view.main)}
                </p>
                <p class="mt-0.5 text-balance text-base leading-[1.625rem]"><AlgText alg={view.main.alg} /></p>
            </div>
        </CaseTrigger>
    {/if}

    {#each view.alternatives as alternative}
        <CaseTrigger
            card={cardOf(alternative)}
            onopen={() => open(alternative, `${name}（替代公式）`)}
            class="relative z-20 flex w-full bg-white text-left transition-colors hover:bg-soft focus-visible:-outline-offset-2 active:bg-mute roomy:col-start-2"
            label="{name}的另一個公式：{alternative.alg}"
        >
            {@render formula(alternative)}
        </CaseTrigger>
    {/each}
    {#if link?.current}
        <span class="pointer-events-none absolute inset-0 z-30 ring-2 ring-inset ring-brand-text"></span>
    {/if}
    {#if set}
        <PickFrame held={cards.holds({ set, name })} />
    {/if}
    <CaseDialog bind:this={dialog} {stage} />
</div>
