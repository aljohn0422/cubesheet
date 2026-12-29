<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import MoveCount from "$lib/components/move-count.svelte";
    import { presentCase, type CaseLine } from "$lib/case-presentation";
    import type { AlgCase, Stage } from "$lib/data/types";
    import AlgText from "./alg-text.svelte";
    import CaseDialog from "./case-dialog.svelte";
    import CaseDiagram from "./case-diagram.svelte";

    let { name, stage, arrow, rows = 1, ...item }: AlgCase & { stage?: Stage; rows?: number } = $props();

    const view = $derived(presentCase(item));
    const listed = $derived(rows > 1 || view.alternatives.length > 0);
</script>

{#snippet count(line: CaseLine)}
    <span class="shrink-0 text-xs font-normal tabular-nums text-fg-2"><MoveCount moves={line.moves} /></span>
{/snippet}

{#snippet formula(line: CaseLine)}
    <span class="mx-4 flex min-h-11 w-full items-baseline gap-3 py-2.5 {line === view.main ? '' : 'border-t border-mute'}">
        <span class="min-w-0 flex-1 text-balance text-sm leading-6"><AlgText alg={line.alg} /></span>
        {@render count(line)}
    </span>
{/snippet}

<div
    class={listed
        ? "ruled-case relative isolate grid grid-rows-subgrid [grid-row:span_calc(var(--rows)+1)] roomy:grid-cols-[6rem_minmax(0,1fr)] roomy:[grid-row:span_var(--rows)]"
        : "flex flex-col"}
    style:--rows={listed ? rows : undefined}
>
    <Dialog.Root>
        {#if listed}
            <Dialog.Trigger
                class="peer absolute inset-0 z-10 focus-visible:-outline-offset-2"
                aria-label="{name}：{view.main.alg}"
            />
            <span
                class="flex items-center gap-4 bg-soft px-4 py-3 transition-colors peer-hover:bg-mute roomy:row-span-full roomy:flex-col roomy:gap-1 roomy:px-2"
            >
                <CaseDiagram setup={view.main.setup} {stage} {arrow} size={80} />
                <span class="text-base font-semibold leading-6 text-brand-text">{name}</span>
            </span>
            <span class="flex transition-colors peer-hover:bg-soft peer-active:bg-mute roomy:col-start-2">{@render formula(view.main)}</span>
        {:else}
            <Dialog.Trigger
                class="flex w-full flex-1 items-start gap-4 p-4 text-left transition-colors hover:bg-soft active:bg-mute"
            >
                <CaseDiagram setup={view.main.setup} {stage} {arrow} size={80} />
                <div class="min-w-0 flex-1">
                    <p class="flex items-baseline justify-between gap-3 text-base font-semibold leading-6 text-brand-text">
                        {name}
                        {@render count(view.main)}
                    </p>
                    <p class="mt-0.5 text-balance text-base leading-[1.625rem]"><AlgText alg={view.main.alg} /></p>
                </div>
            </Dialog.Trigger>
        {/if}
        <CaseDialog title={name} line={view.main} {stage} />
    </Dialog.Root>

    {#each view.alternatives as alternative}
        <Dialog.Root>
            <Dialog.Trigger
                class="relative z-20 flex w-full bg-white text-left transition-colors hover:bg-soft focus-visible:-outline-offset-2 active:bg-mute roomy:col-start-2"
                aria-label="{name}的另一個公式：{alternative.alg}"
            >
                {@render formula(alternative)}
            </Dialog.Trigger>
            <CaseDialog title="{name}（替代公式）" line={alternative} {stage} />
        </Dialog.Root>
    {/each}
</div>
