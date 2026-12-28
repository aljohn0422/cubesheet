<script lang="ts">
    import { goto } from "$app/navigation";
    import { page } from "$app/state";
    import CaseSections from "$lib/components/case-sections.svelte";
    import CaseTile from "$lib/components/case-tile.svelte";
    import GroupNote from "$lib/components/zbll/group-note.svelte";
    import { presentCase } from "$lib/case-presentation";
    import { zbllSubsets } from "$lib/data/zbll";
    import { zbllNotes } from "$lib/data/zbll-notes";
    import { asInNote } from "$lib/zbll/note";
    import { isCase } from "$lib/data/util";
    import type { AlgSection } from "$lib/data/types";

    const set = $derived(page.url.searchParams.get("set"));
    const subset = $derived.by(() => {
        const { name, sections } = zbllSubsets.find((s) => s.name === set) ?? zbllSubsets[0];
        return { name, sections: sections.map((s) => asInNote(s, zbllNotes[s.header])) };
    });
    const group = $derived(
        subset.sections.find((s) => s.header === page.url.searchParams.get("group")),
    );
    const note = $derived(group && zbllNotes[group.header]);
    const shown = $derived(group ? [group] : subset.sections);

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
    <p class="pt-1 text-sm font-semibold text-fg">形狀</p>
    <div class="{tileRow}" role="group" aria-label="形狀">
        {#each zbllSubsets as s (s.name)}
            <CaseTile
                label={s.name}
                selected={s.name === subset.name}
                setup={iconSetup(s.sections[0])}
                stage="oll"
                onclick={() => select(s.name)}
            />
        {/each}
    </div>

    <p class="pt-1 text-sm font-semibold text-fg max-sm:mt-2">小組</p>
    <div class="{tileRow}" role="group" aria-label="小組">
        <CaseTile label="全部" selected={!group} onclick={() => select(subset.name)} />
        {#each subset.sections as section (section.header)}
            <CaseTile
                label={section.header}
                selected={section === group}
                setup={iconSetup(section)}
                stage="ll"
                onclick={() => select(subset.name, section.header)}
            />
        {/each}
    </div>
</div>

{#key subset.name + (group?.header ?? "")}
    {#if note}
        <GroupNote {note} />
    {/if}
    <CaseSections sections={shown} />
{/key}
