<script lang="ts">
    import { Check, ListFilter } from "lucide-svelte";
    import type { Show } from "$lib/timer/place";

    let { views, show, onchange, open = $bindable() }: { views: { key: Show; label: string }[]; show: Show; onchange: (next: Show) => void; open: boolean } = $props();

    let box = $state<HTMLElement>();
    let button = $state<HTMLButtonElement>();

    export function close() {
        open = false;
        button?.focus({ preventScroll: true });
    }

    function choose(next: Show) {
        close();
        if (next !== show) onchange(next);
    }

    function closeOutside(e: PointerEvent) {
        if (open && !box?.contains(e.target as Node)) open = false;
    }

    function leave(e: FocusEvent) {
        const next = e.relatedTarget as Node | null;
        if (next && !box?.contains(next)) open = false;
    }
</script>

<svelte:window onpointerdown={closeOutside} />

<div class="bar" bind:this={box} onfocusout={leave}>
    <h2>{views.find((v) => v.key === show)?.label}</h2>
    <button type="button" class="tool-button" class:open class:changed={show !== "newest"} bind:this={button} aria-label="看哪些" aria-expanded={open} aria-controls="list-view" onclick={() => (open = !open)}>
        <ListFilter class="size-5" aria-hidden="true" />
    </button>
    {#if open}
        <div class="menu" id="list-view" role="group" aria-label="看哪些">
            {#each views as v (v.key)}
                <button type="button" class:on={v.key === show} aria-pressed={v.key === show} onclick={() => choose(v.key)}>
                    {v.label}{#if v.key === show}<Check class="size-4" aria-hidden="true" />{/if}
                </button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .bar {
        position: relative;
        z-index: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    h2 {
        margin: 0;
        font: 600 0.9375rem/1.25rem var(--ui);
    }

    .tool-button {
        margin-right: -12px;
    }

    .open {
        background: var(--hover);
    }

    .open,
    .changed {
        color: var(--ink);
    }

    .menu {
        position: absolute;
        top: calc(100% + 4px);
        right: -12px;
        width: 168px;
        padding: 4px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--panel);
        box-shadow: 0 12px 32px var(--shadow);
        animation: menu-in 0.15s ease-out;
    }

    .menu button {
        display: flex;
        width: 100%;
        height: 44px;
        align-items: center;
        justify-content: space-between;
        padding: 0 12px;
        border-radius: 8px;
        font: 500 0.9375rem/1 var(--ui);
        color: var(--muted);
    }

    .menu .on {
        font-weight: 600;
        color: var(--ink);
    }

    @keyframes menu-in {
        from {
            opacity: 0;
            translate: 0 -4px;
        }
    }

    @media (hover: hover) and (pointer: fine) {
        .menu button:hover {
            background: var(--hover);
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .menu {
            animation: none;
        }
    }
</style>
