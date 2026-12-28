<script lang="ts">
    import type { RecentWindow } from "$lib/timer/prefs";
    import type { Solve } from "$lib/timer/schema";
    import { formatSolve, result, trimmedIndexes } from "$lib/timer/stats";

    let { solves, window }: { solves: Solve[]; window: RecentWindow } = $props();

    const SIZE: Record<RecentWindow, number> = { none: 0, ao5: 5, ao12: 12 };

    const recent = $derived.by(() => {
        const size = SIZE[window];
        const last = size ? solves.slice(-size) : [];
        const trimmed = last.length === size ? trimmedIndexes(last.map(result)) : new Set<number>();
        return last.map((s, i) => ({ id: s.id, text: formatSolve(s), trimmed: trimmed.has(i) }));
    });
</script>

{#if recent.length}
    <ol class="recent" aria-label="最近 {recent.length} 次成績">
        {#each recent as r (r.id)}
            <li class:muted={r.trimmed}>{r.trimmed ? `(${r.text})` : r.text}</li>
        {/each}
    </ol>
{/if}

<style>
    .recent {
        max-width: 760px;
        margin: 0 auto 20px;
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 4px 16px;
        font: 500 clamp(13px, 1.2vw, 15px) / 1.6 var(--mono);
        letter-spacing: -0.04em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
</style>
