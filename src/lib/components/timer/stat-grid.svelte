<script lang="ts">
    import { ChevronRight } from "lucide-svelte";
    import type { RecentWindow } from "$lib/timer/prefs";
    import { formatResult, type SessionStats } from "$lib/timer/stats";

    let {
        stats,
        window,
        onselect,
    }: {
        stats: SessionStats | undefined;
        window: RecentWindow;
        onselect: (window: RecentWindow) => void;
    } = $props();

    const cells = $derived([
        { key: "ao5" as const, label: "ao5", value: formatResult(stats?.ao5 ?? null) },
        { key: "ao12" as const, label: "ao12", value: formatResult(stats?.ao12 ?? null) },
        { key: null, label: "最佳", value: formatResult(stats?.best ?? null) },
        { key: null, label: "次數", value: String(stats?.count ?? 0), href: "/timer/results" },
    ]);
</script>

<section class="stats" aria-label="統計">
    {#each cells as cell (cell.label)}
        <div class="stat">
            <span class="stat-label">
                {#if cell.href}
                    <a href={cell.href} class="stat-link" aria-label="看全部 {cell.value} 次成績">{cell.label}<ChevronRight class="size-3.5" aria-hidden="true" /></a>
                {:else}
                    {cell.label}
                {/if}
                {#if cell.key}
                    {@const on = window === cell.key}
                    <button
                        type="button"
                        class="eye"
                        class:on
                        aria-pressed={on}
                        aria-label="{on ? '隱藏' : '顯示'}計入 {cell.label} 的成績"
                        onclick={() => onselect(on ? "none" : cell.key!)}
                    >
                        {#if on}
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                                ><path d="M2.5 12C5 7.8 8.2 5.8 12 5.8s7 2 9.5 6.2C19 16.2 15.8 18.2 12 18.2S5 16.2 2.5 12z" /><circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" /></svg
                            >
                        {:else}
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
                                ><path d="M3 10.5c2.5 3.2 5.5 4.8 9 4.8s6.5-1.6 9-4.8" /><path d="M6.6 14.2 5.3 16.4M12 15.4v2.6M17.4 14.2l1.3 2.2" /></svg
                            >
                        {/if}
                    </button>
                {/if}
            </span>
            <span class="stat-value">{cell.value}</span>
        </div>
    {/each}
</section>

<style>
    .stats {
        max-width: 760px;
        margin: 0 auto;
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
    }

    .stat {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        min-width: 0;
        padding: 4px 0;
    }

    .stat-label {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 2px;
        height: 12px;
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
        letter-spacing: 0.04em;
        color: var(--muted);
    }

    .stat-link {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 2px;
    }

    .stat-link::after {
        content: "";
        position: absolute;
        inset: -14px -16px -36px;
        border-radius: 10px;
    }

    .stat-link:hover {
        color: var(--ink);
    }

    .eye {
        position: absolute;
        top: 50%;
        left: 100%;
        z-index: 1;
        width: 44px;
        height: 44px;
        transform: translate(-12px, -50%);
        border-radius: 10px;
        display: grid;
        place-items: center;
        color: var(--muted);
    }

    .eye:focus-visible {
        outline-offset: -4px;
    }

    .eye.on {
        color: var(--ink);
    }

    .stat-value {
        font: 600 clamp(16px, 2vw, 26px) / 1.2 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        white-space: nowrap;
    }
</style>
