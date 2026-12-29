<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import CaseTile from "$lib/components/case-tile.svelte";
    import { presentCase } from "$lib/case-presentation";
    import type { AlgSection, AlgSubset, Stage } from "$lib/data/types";
    import { isCase } from "$lib/data/util";

    let {
        subsets,
        subset,
        group,
        labels,
        stages,
    }: {
        subsets: AlgSubset[];
        subset: AlgSubset;
        group?: AlgSection;
        labels: [string, string];
        stages: [Stage, Stage];
    } = $props();

    function select(set: string, groupName?: string) {
        const url = new URL(page.url);
        url.searchParams.set("set", set);
        if (groupName) url.searchParams.set("group", groupName);
        else url.searchParams.delete("group");
        url.hash = "";
        goto(url, { replaceState: true, noScroll: true, keepFocus: true });
    }

    const tileRow =
        "flex gap-2 sm:flex-wrap max-sm:-mx-6 max-sm:snap-x max-sm:scroll-px-6 max-sm:overflow-x-auto max-sm:px-6 max-sm:pb-2 max-sm:[&>*]:snap-start";

    function iconSetup(section: AlgSection) {
        const first = section.algorithms.find(isCase);
        return first && presentCase(first).main.setup;
    }
</script>

<div class="mb-12 grid gap-x-4 gap-y-3 sm:grid-cols-[3rem_minmax(0,1fr)]">
    <p class="pt-1 text-sm font-semibold text-fg">{labels[0]}</p>
    <div class={tileRow} role="group" aria-label={labels[0]}>
        {#each subsets as s (s.name)}
            <CaseTile
                label={s.name}
                selected={s.name === subset.name}
                setup={iconSetup(s.sections[0])}
                stage={stages[0]}
                onclick={() => select(s.name)}
            />
        {/each}
    </div>

    <p class="pt-1 text-sm font-semibold text-fg max-sm:mt-2">{labels[1]}</p>
    <div class={tileRow} role="group" aria-label={labels[1]}>
        <CaseTile label="全部" selected={!group} onclick={() => select(subset.name)} />
        {#each subset.sections as section (section.header)}
            <CaseTile
                label={section.header}
                selected={section === group}
                setup={iconSetup(section)}
                stage={stages[1]}
                onclick={() => select(subset.name, section.header)}
            />
        {/each}
    </div>
</div>
