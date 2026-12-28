<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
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
        aside,
        tinted,
        ...item
    }: AlgCase & { stage?: Stage; rows?: number; aside?: string; tinted?: (moves: string[]) => boolean } = $props();

    const view = $derived(presentCase(item));
</script>

{#snippet count(line: CaseLine)}
    <span class="shrink-0 text-xs font-normal tabular-nums text-fg-2">{line.moves} 步</span>
{/snippet}

<div
    class={rows > 1 ? "grid" : "flex flex-col"}
    style={rows > 1 ? `grid-row: span ${rows}; grid-template-rows: subgrid;` : undefined}
>
    <Dialog.Root>
        <Dialog.Trigger
            class="flex w-full flex-1 items-start gap-4 p-4 text-left transition-colors hover:bg-soft active:bg-mute"
        >
            <CaseDiagram setup={view.main.setup} {stage} {arrow} size={80} />
            <div class="flex min-h-20 min-w-0 flex-1 flex-col justify-center">
                <p class="flex items-baseline justify-between gap-3 text-base font-semibold leading-6 text-fg">
                    <span>
                        {name}
                        {#if aside}
                            <span class="ml-1 text-xs font-normal text-fg-2">{aside}</span>
                        {/if}
                    </span>
                    {@render count(view.main)}
                </p>
                <p class="mt-0.5 text-balance text-base leading-[1.625rem]"><AlgText alg={view.main.alg} {tinted} /></p>
            </div>
        </Dialog.Trigger>
        <CaseDialog title={name} line={view.main} {stage} />
    </Dialog.Root>

    {#each view.alternatives as alternative}
        <Dialog.Root>
            <Dialog.Trigger
                class="flex w-full px-4 text-left transition-colors hover:bg-soft active:bg-mute"
                aria-label="{name}的另一個公式：{alternative.alg}"
            >
                <span class="flex min-h-11 flex-1 items-baseline gap-3 border-t border-divider py-2.5">
                    <span class="min-w-0 flex-1 text-balance text-sm leading-6"><AlgText alg={alternative.alg} /></span>
                    {@render count(alternative)}
                </span>
            </Dialog.Trigger>
            <CaseDialog title="{name}（替代公式）" line={alternative} {stage} />
        </Dialog.Root>
    {/each}
</div>
