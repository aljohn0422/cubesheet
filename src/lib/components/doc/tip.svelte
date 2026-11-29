<script lang="ts">
    import type { Snippet } from "svelte";

    let { title = "提示", children }: { title?: string; children: Snippet } = $props();
</script>

<aside class="my-4 rounded-lg bg-brand-soft px-4 py-3 leading-7 text-fg">
    <p class="text-sm font-semibold text-brand-deep">{title}</p>
    <div class="mt-1">{@render children()}</div>
</aside>
