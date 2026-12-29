<script lang="ts">
    import { page } from "$app/state";
    import CaseSections from "$lib/components/case-sections.svelte";
    import SubsetPicker from "$lib/components/subset-picker.svelte";
    import { zblsSubsets } from "$lib/data/zbls";

    const set = $derived(page.url.searchParams.get("set"));
    const subset = $derived(zblsSubsets.find((s) => s.name === set) ?? zblsSubsets[0]);
    const group = $derived(subset.sections.find((s) => s.header === page.url.searchParams.get("group")));
</script>

<SubsetPicker subsets={zblsSubsets} {subset} {group} labels={["分組", "F2L"]} stages={["f2l", "f2l"]} />

{#key subset.name + (group?.header ?? "")}
    <CaseSections set="zbls" sections={group ? [group] : subset.sections} />
{/key}
