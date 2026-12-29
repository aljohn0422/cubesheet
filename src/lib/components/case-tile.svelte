<script lang="ts">
    import { drawnFromCorner } from "$lib/case-presentation";
    import type { Stage } from "$lib/data/types";
    import CaseDiagram from "./cube/case-diagram.svelte";

    let {
        label,
        selected,
        onclick,
        setup = undefined as string | undefined,
        stage = undefined as Stage | undefined,
    }: {
        label: string;
        selected: boolean;
        onclick: () => void;
        setup?: string;
        stage?: Stage;
    } = $props();

    const diagramSize = $derived(
        drawnFromCorner(stage)
            ? "[&>svg]:size-[3.75rem] md:[&>svg]:size-[4.125rem]"
            : "[&>svg]:size-[3.25rem] md:[&>svg]:size-14 roomy:[&>svg]:size-[4.75rem]",
    );
</script>

<button
    type="button"
    aria-pressed={selected}
    class="flex min-w-0 flex-col items-center gap-0.5 rounded-xl border bg-white px-1 pb-1.5 pt-2 md:gap-1.5 md:pb-2 md:pt-3 transition-colors {diagramSize} {selected
        ? 'border-brand-text shadow-[inset_0_0_0_1px_theme(colors.brand.text)]'
        : 'border-divider hover:border-line hover:bg-soft'}"
    {onclick}
>
    {#if setup}
        <CaseDiagram {setup} {stage} size={56} />
    {:else}
        <svg viewBox="0 0 52 52" aria-hidden="true">
            {#each [0, 1, 2] as row}
                {#each [0, 1, 2] as col}
                    <rect
                        x={7 + col * 13.5}
                        y={7 + row * 13.5}
                        width="11"
                        height="11"
                        rx="2"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.5"
                    />
                {/each}
            {/each}
        </svg>
    {/if}
    <span class="whitespace-nowrap rounded px-2 text-sm font-semibold leading-6 text-fg roomy:text-base roomy:leading-6 {selected ? 'bg-brand' : ''}">{label}</span>
</button>
