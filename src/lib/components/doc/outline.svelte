<script lang="ts">
    import { tick } from "svelte";
    import { outline } from "./outline-state.svelte";

    let { compact = false, onnavigate }: { compact?: boolean; onnavigate?: () => void } = $props();

    let list = $state<HTMLElement>();
    let marker = $state({ top: 0, height: 0 });

    $effect(() => {
        if (compact) return;
        void outline.activeId;
        void outline.entries;
        tick().then(() => {
            const link = list?.querySelector<HTMLElement>("[aria-current]");
            marker = link ? { top: link.offsetTop, height: link.offsetHeight } : { top: 0, height: 0 };
        });
    });
</script>

{#if outline.entries.length > 1}
    <nav aria-label="本頁目錄" class="relative">
        {#if !compact}
            <p class="mb-1 text-sm font-semibold text-fg">本頁目錄</p>
        {/if}
        <div class="relative {compact ? '' : 'border-l border-divider pl-4'}">
            {#if !compact && marker.height}
                <span
                    class="absolute -left-px w-0.5 rounded-full bg-brand transition-[top,height] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
                    style="top: {marker.top + 6}px; height: {marker.height - 12}px;"
                    aria-hidden="true"
                ></span>
            {/if}
            <ul bind:this={list}>
                {#each outline.entries as entry (entry.id)}
                    {@const active = entry.id === outline.activeId}
                    <li>
                        <a
                            href="#{entry.id}"
                            onclick={onnavigate}
                            aria-current={active ? "location" : undefined}
                            class="nav-link {active ? 'font-medium text-fg' : 'text-fg-2 hover:text-fg'}"
                        >
                            <span>{entry.title}</span>
                            {#if entry.count}
                                <span class="text-xs tabular-nums text-fg-2">{entry.count}</span>
                            {/if}
                        </a>
                    </li>
                {/each}
            </ul>
        </div>
    </nav>
{/if}
