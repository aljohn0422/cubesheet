<script lang="ts">
    import CaseSections from "$lib/components/case-sections.svelte";
    import { pllSections as sections } from "$lib/data/cfop-pll";
</script>

<CaseSections set="pll" {sections} />
