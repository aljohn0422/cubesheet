<script lang="ts">
    import CaseGrid from "./case-grid.svelte";
    import Vis2dCard from "./cube/vis2dCard.svelte";
    import Section from "./section.svelte";
    import { DIVIDER, type AlgSection } from "$lib/data/types";
    import { countAlgs, isCase } from "$lib/data/util";

    const rowsOf = (section: AlgSection) =>
        1 + Math.max(0, ...section.algorithms.filter(isCase).map((c) => c.alternatives?.length ?? 0));

    let {
        sections,
    }: {
        sections: AlgSection[];
    } = $props();
</script>

{#each sections as section (section.header)}
    <Section title={section.header} count={countAlgs(section)}>
        <CaseGrid>
            {@const rows = rowsOf(section)}
            {#each section.algorithms as item}
                {#if item === DIVIDER}
                    <div class="col-span-full -mt-px h-2 border-t bg-soft" aria-hidden="true"></div>
                {:else}
                    <Vis2dCard {...item} stage={section.stage} {rows} />
                {/if}
            {/each}
        </CaseGrid>
    </Section>
{/each}
