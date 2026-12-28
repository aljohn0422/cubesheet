<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { presentCase, stageStickers, type CaseLine } from "$lib/case-presentation";
    import type { AlgCase, Stage } from "$lib/data/types";
    import AlgText from "./alg-text.svelte";
    import CaseDialogBody from "./case-dialog-body.svelte";
    import CaseDiagram from "./case-diagram.svelte";

    let { name, stage, arrow, rows = 1, ...item }: AlgCase & { stage?: Stage; rows?: number } = $props();

    const view = $derived(presentCase(item));
</script>

{#snippet count(line: CaseLine)}
    <span class="shrink-0 text-xs font-normal tabular-nums text-fg-2">{line.moves} 步</span>
{/snippet}

{#snippet playerDialog(title: string, line: CaseLine)}
    <Dialog.Content class="w-[calc(100vw-1rem)] max-w-md gap-2 px-4 pb-3 pt-4 sm:px-6 sm:pb-4">
        <Dialog.Header class="pr-24 text-left">
            <Dialog.Title class="text-xl font-semibold leading-8 tracking-[-0.01em] text-fg">{title}</Dialog.Title>
        </Dialog.Header>
        <CaseDialogBody {line} stickers={stageStickers(stage)} />
    </Dialog.Content>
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
                    {name}
                    {@render count(view.main)}
                </p>
                <p class="mt-0.5 text-balance text-base leading-[1.625rem]"><AlgText alg={view.main.alg} /></p>
            </div>
        </Dialog.Trigger>
        {@render playerDialog(name, view.main)}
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
            {@render playerDialog(`${name}（替代公式）`, alternative)}
        </Dialog.Root>
    {/each}
</div>
