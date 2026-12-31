<script lang="ts">
    import { page } from "$app/state";
    import CaseSections from "$lib/components/case-sections.svelte";
    import SubsetPicker from "$lib/components/subset-picker.svelte";
    import GroupNote from "$lib/components/zbll/group-note.svelte";
    import { zbllSubsets } from "$lib/data/zbll";
    import { zbllNotes } from "$lib/data/zbll-notes";
    import type { CaseLink } from "$lib/data/types";
    import { cardAnchor, noteHref, pointsTo } from "$lib/zbll/links";
    import { asInNote } from "$lib/zbll/note";

    const set = $derived(page.url.searchParams.get("set"));
    const subset = $derived.by(() => {
        const { name, sections } = zbllSubsets.find((s) => s.name === set) ?? zbllSubsets[0];
        return { name, sections: sections.map((s) => asInNote(s, zbllNotes[s.header])) };
    });
    const group = $derived(subset.sections.find((s) => s.header === page.url.searchParams.get("group")));
    const note = $derived(group && zbllNotes[group.header]);

    function linkOf(name: string): CaseLink | undefined {
        const [id, href] = [cardAnchor(name), noteHref(name)];
        return href ? { id, href, label: "到筆記", current: pointsTo(page.url.hash, id) } : undefined;
    }
</script>

<SubsetPicker subsets={zbllSubsets} {subset} {group} labels={["形狀", "小組"]} stages={["oll", "ll"]} />

{#key subset.name + (group?.header ?? "")}
    {#if note}
        <GroupNote {note} />
    {/if}
    <CaseSections set="zbll" sections={group ? [group] : subset.sections} {linkOf} />
{/key}
