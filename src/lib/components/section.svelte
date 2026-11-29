<script lang="ts">
    import type { Snippet } from "svelte";
    import { anchorId } from "$lib/anchor";

    let {
        title,
        count = undefined as number | undefined,
        children,
    }: {
        title: string;
        count?: number;
        children: Snippet;
    } = $props();

    const id = $derived(anchorId(title));
</script>

<section {id} data-outline={title} data-count={count} class="mt-12 border-t border-divider pt-6 first:mt-0">
    <h2 class="group mb-5 flex items-center gap-2.5 text-2xl font-semibold leading-8 tracking-[-0.02em] text-fg">
        {title}
        {#if count !== undefined}
            <span class="badge">{count}</span>
        {/if}
        <a
            href="#{id}"
            class="text-brand-text opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100"
            aria-label="連到「{title}」">#</a
        >
    </h2>
    {@render children()}
</section>
