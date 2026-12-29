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

    const tileRow =
        "relative flex gap-2 sm:flex-wrap sm:gap-1.5 max-sm:-mx-6 max-sm:snap-x max-sm:scroll-px-6 max-sm:overflow-x-auto max-sm:px-6 max-sm:pb-2 max-sm:[&>*]:snap-start";

    function iconSetup(section: AlgSection) {
        const first = section.algorithms.find(isCase);
        return first && presentCase(first).main.setup;
    }
</script>

{#snippet tab(label: string, selected: boolean, onclick: () => void)}
    <button type="button" class="tab shrink-0 whitespace-nowrap px-2.5 after:!bottom-0 after:!inset-x-2.5" aria-pressed={selected} {onclick}>{label}</button>
{/snippet}

{#snippet tabs()}
    <div
        class="relative flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none] max-lg:-mr-6 max-lg:pr-6"
        use:centred={subset.name + group?.header}
    >
        <div class="flex lg:-ml-2.5" role="group" aria-label={labels[0]}>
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

<div bind:this={picker} class="mb-12 grid gap-x-4 gap-y-3 sm:grid-cols-[3rem_minmax(0,1fr)]">
    <p class="pt-1 text-sm font-semibold text-fg">{labels[0]}</p>
    <div class={tileRow} role="group" aria-label={labels[0]} use:centred={subset.name}>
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
    <div class={tileRow} role="group" aria-label={labels[1]} use:centred={subset.name + group?.header}>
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
