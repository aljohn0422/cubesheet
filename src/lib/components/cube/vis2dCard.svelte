<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import MoveCount from "$lib/components/move-count.svelte";
    import { presentCase, type CaseLine } from "$lib/case-presentation";
    import type { AlgCase, Stage } from "$lib/data/types";
    import AlgText from "./alg-text.svelte";
    import CaseDialog from "./case-dialog.svelte";
    import CaseDiagram from "./case-diagram.svelte";

    let {
        name,
        stage,
        arrow,
        rows = 1,
        ...item
    }: AlgCase & { stage?: Stage; rows?: number } = $props();

    const view = $derived(presentCase(item));
    const listed = $derived(rows > 1 || view.alternatives.length > 0);
</script>

{#snippet count(line: CaseLine)}
    <span class="shrink-0 text-xs font-normal tabular-nums text-fg-2"><MoveCount moves={line.moves} /></span>
{/snippet}

{#snippet formula(line: CaseLine, first = false)}
    <span class="mx-4 flex min-h-11 flex-1 items-baseline gap-3 py-2.5 {first ? '' : 'border-t border-divider'}">
        <span class="min-w-0 flex-1 text-balance text-sm leading-6"><AlgText alg={line.alg} /></span>
        {@render count(line)}
    </span>
{/snippet}

<div
    class={rows > 1 ? "grid" : "flex flex-col"}
    style={rows > 1 ? `grid-row: span ${rows}; grid-template-rows: subgrid;` : undefined}
>
    <Dialog.Root>
        {#if listed}
            <Dialog.Trigger
                class="group flex w-full flex-col items-stretch text-left transition-colors hover:bg-soft active:bg-mute"
            >
                <span class="flex items-center gap-4 bg-soft px-4 py-3 transition-colors group-hover:bg-mute">
                    <CaseDiagram setup={view.main.setup} {stage} {arrow} size={80} />
                    <span class="text-base font-semibold leading-6 text-fg">{name}</span>
                </span>
                {@render formula(view.main, true)}
            </Dialog.Trigger>
        {:else}
            <Dialog.Trigger
                class="flex w-full flex-1 items-start gap-4 p-4 text-left transition-colors hover:bg-soft active:bg-mute"
            >
                <CaseDiagram setup={view.main.setup} {stage} {arrow} size={80} />
                <div class="min-w-0 flex-1">
                    <p class="flex items-baseline justify-between gap-3 text-base font-semibold leading-6 text-fg">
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
                class="flex w-full text-left transition-colors hover:bg-soft active:bg-mute"
                aria-label="{name}的另一個公式：{alternative.alg}"
            >
                {@render formula(alternative)}
            </Dialog.Trigger>
            <CaseDialog title="{name}（替代公式）" line={alternative} {stage} />
        </Dialog.Root>
    {/each}
</div>
