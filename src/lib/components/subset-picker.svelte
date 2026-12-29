<script lang="ts">
    import { tick } from "svelte";
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import { pageBar } from "$lib/components/doc/page-bar.svelte";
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
        return goto(url, { replaceState: true, noScroll: true, keepFocus: true });
    }

    let picker = $state<HTMLElement>();

    async function jump(set: string, groupName?: string) {
        await select(set, groupName);
        picker?.nextElementSibling?.scrollIntoView();
    }

    $effect(() => {
        if (!picker) return;
        const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
        const observer = new IntersectionObserver(
            ([entry]) => (pageBar.tabs = !entry.isIntersecting && entry.boundingClientRect.top < 0 ? tabs : undefined),
            { rootMargin: `-${bar}px 0px 0px` },
        );
        observer.observe(picker);
        return () => {
            observer.disconnect();
            pageBar.tabs = undefined;
        };
    });

    function centred(row: HTMLElement, _choice: string) {
        const update = () => {
            const chosen = [...row.querySelectorAll<HTMLElement>("[aria-pressed=true]")].at(-1);
            if (chosen) row.scrollLeft = chosen.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
        };
        update();
        return { update: () => void tick().then(update) };
    }

    const tileRow = "grid grid-cols-4 gap-2 md:grid-cols-[repeat(var(--columns),minmax(0,1fr))]";

    function iconSetup(section: AlgSection) {
        const first = section.algorithms.find(isCase);
        return first && presentCase(first).main.setup;
    }
</script>

{#snippet tab(label: string, selected: boolean, onclick: () => void)}
    <button type="button" class="group flex min-h-11 shrink-0 items-center whitespace-nowrap px-0.5 text-base font-medium" aria-pressed={selected} {onclick}>
        <span class="rounded-md px-2 py-0.5 leading-6 transition-colors {selected ? 'bg-brand font-semibold text-fg' : 'text-fg-2 group-hover:bg-soft group-hover:text-fg'}">{label}</span>
    </button>
{/snippet}

{#snippet tabs()}
    <div
        class="relative flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none] max-lg:-mr-6 max-lg:pr-6"
        use:centred={subset.name + group?.header}
    >
        <div class="flex lg:-ml-2" role="group" aria-label={labels[0]}>
            {#each subsets as s (s.name)}
                {@render tab(s.name, s.name === subset.name, () => jump(s.name))}
            {/each}
        </div>
        <span class="mx-2 h-5 w-px shrink-0 bg-divider" aria-hidden="true"></span>
        <div class="flex" role="group" aria-label={labels[1]}>
            {@render tab("全部", !group, () => jump(subset.name))}
            {#each subset.sections as section (section.header)}
                {@render tab(section.header, section === group, () => jump(subset.name, section.header))}
            {/each}
        </div>
    </div>
{/snippet}

<div bind:this={picker} class="mb-10 grid gap-4 md:mb-12 md:gap-5 [container-type:inline-size]" style:--columns={subsets.length}>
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

    <div class={tileRow} role="group" aria-label={labels[1]}>
        <CaseTile label="全部" stage={stages[1]} selected={!group} onclick={() => select(subset.name)} />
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
