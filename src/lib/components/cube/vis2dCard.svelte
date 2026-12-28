<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { presentCase, stageStickers, type CaseLine } from "$lib/case-presentation";
    import type { AlgCase } from "$lib/data/types";
    import CaseDialogBody from "./case-dialog-body.svelte";
    import CaseDiagram from "./case-diagram.svelte";

    let { name, stage, arrow, rows = 1, ...item }: AlgCase & { stage?: string; rows?: number } = $props();

    const view = $derived(presentCase(item));
</script>

{#snippet algText(text: CaseLine, size = "text-alg")}
    <span class="font-mono font-semibold text-fg {size}"
        >{#each text.chunks as chunk, i}<span class="inline-block max-w-full">{chunk}</span
            >{i < text.chunks.length - 1 ? " " : ""}{/each}</span
    >
{/snippet}

{#snippet playerDialog(title: string, line: CaseLine)}
    <Dialog.Content class="w-[calc(100vw-1rem)] max-w-md gap-3 px-4 pb-5 pt-4 sm:max-w-sm sm:px-5">
        <Dialog.Header class="border-b border-divider pb-3 pr-24 text-left">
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
            <div class="min-w-0 flex-1">
                <p class="flex items-baseline justify-between gap-3 text-sm font-semibold text-fg">
                    {name}
                    <span class="shrink-0 text-xs font-normal tabular-nums text-fg-2">{view.main.moves} 步</span>
                </p>
                <p class="mt-1 text-balance text-alg">{@render algText(view.main)}</p>
            </div>
        </Dialog.Trigger>
        {@render playerDialog(name, view.main)}
    </Dialog.Root>

    {#each view.alternatives as alternative}
        <Dialog.Root>
            <Dialog.Trigger
                class="flex min-h-11 w-full items-baseline gap-3 border-t border-divider px-4 py-2.5 text-left transition-colors hover:bg-soft active:bg-mute"
            >
                <span class="shrink-0 text-xs text-fg-2">或</span>
                <span class="min-w-0 flex-1 text-balance text-sm">{@render algText(alternative, "text-sm")}</span>
                <span class="shrink-0 text-xs tabular-nums text-fg-2">{alternative.moves} 步</span>
            </Dialog.Trigger>
            {@render playerDialog(`${name}（替代公式）`, alternative)}
        </Dialog.Root>
    {/each}
</div>
