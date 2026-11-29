<script lang="ts">
    import { page } from "$app/state";
    import { chapterPages as pages } from "$lib/nav";

    const index = $derived(pages.findIndex((p) => p.url === page.url.pathname));
    const prev = $derived(index > 0 ? pages[index - 1] : undefined);
    const next = $derived(index >= 0 && index < pages.length - 1 ? pages[index + 1] : undefined);

    const card =
        "flex min-h-11 flex-col rounded-lg border border-divider px-4 py-3 transition-colors hover:border-brand-text";
</script>

{#if prev || next}
    <nav aria-label="上一頁與下一頁" class="mt-16 grid gap-4 border-t border-divider pt-6 sm:grid-cols-2 print:hidden">
        {#if prev}
            <a href={prev.url} class={card}>
                <span class="text-xs text-fg-2">上一頁</span>
                <span class="text-sm font-semibold text-brand-text">{prev.title}</span>
            </a>
        {:else}
            <span class="max-sm:hidden"></span>
        {/if}
        {#if next}
            <a href={next.url} class="{card} sm:items-end sm:text-right">
                <span class="text-xs text-fg-2">下一頁</span>
                <span class="text-sm font-semibold text-brand-text">{next.title}</span>
            </a>
        {/if}
    </nav>
{/if}
