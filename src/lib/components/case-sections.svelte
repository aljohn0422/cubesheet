<script lang="ts">
    import { untrack } from "svelte";
    import { navigating } from "$app/state";
    import CaseGrid from "./case-grid.svelte";
    import Vis2dCard from "./cube/vis2dCard.svelte";
    import AddSection from "./cards/add-section.svelte";
    import Section from "./section.svelte";
    import type { SetId } from "$lib/cards/deck";
    import { DIVIDER, type AlgSection } from "$lib/data/types";
    import { countAlgs, isCase } from "$lib/data/util";

    const rowsOf = (section: AlgSection) =>
        1 + Math.max(0, ...section.algorithms.filter(isCase).map((c) => c.alternatives?.length ?? 0));

    let {
        sections,
        set,
    }: {
        sections: AlgSection[];
        set: SetId;
    } = $props();

    const arriving = navigating.to !== null && navigating.type !== "popstate" && !navigating.to.url.hash;
    let filled = $state(arriving ? 1 : untrack(() => sections.length));

    $effect(() => {
        if (filled >= sections.length) return;
        let task: ReturnType<typeof setTimeout>;
        const frame = requestAnimationFrame(() => (task = setTimeout(() => filled++)));
        return () => {
            cancelAnimationFrame(frame);
            clearTimeout(task);
        };
    });
</script>

{#each sections as section, index (section.header)}
    <Section title={section.header} count={countAlgs(section)}>
        {#snippet action()}
            <AddSection {set} cases={section.algorithms.filter(isCase)} />
        {/snippet}
        {#if index < filled}
            <CaseGrid>
                {@const rows = rowsOf(section)}
                {#each section.algorithms as item}
                    {#if item === DIVIDER}
                        <div class="col-span-full -mt-px h-2 border-t bg-soft" aria-hidden="true"></div>
                    {:else}
                        <Vis2dCard {...item} {set} stage={section.stage} {rows} />
                    {/if}
                {/each}
            </CaseGrid>
        {/if}
    </Section>
{/each}
