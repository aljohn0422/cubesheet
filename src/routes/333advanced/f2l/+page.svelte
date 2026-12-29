<script lang="ts">
    import CaseSections from "$lib/components/case-sections.svelte";
    import { advancedF2lSections as sections } from "$lib/data/advanced-f2l";
</script>

<CaseSections set="advanced-f2l" {sections} />
