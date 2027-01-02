<script lang="ts">
    import { formatResult, type SessionStats } from "$lib/timer/stats";

    let { stats }: { stats: SessionStats | undefined } = $props();

    const rows = $derived([
        { label: "single", now: stats?.last ?? null, best: stats?.best ?? null },
        { label: "ao5", now: stats?.ao5 ?? null, best: stats?.bestAo5?.average ?? null },
        { label: "ao12", now: stats?.ao12 ?? null, best: stats?.bestAo12?.average ?? null },
        { label: "ao100", now: stats?.ao100 ?? null, best: stats?.bestAo100?.average ?? null },
    ]);
</script>

<a href="/timer/results" class="stats" aria-label="看全部 {stats?.count ?? 0} 次成績">
    <span class="label now-head">now</span>
    <span class="label">best</span>
    {#each rows as row (row.label)}
        <span class="label">{row.label}</span>
        <span class="time">{formatResult(row.now)}</span>
        <span class="time best">{formatResult(row.best)}</span>
    {/each}
</a>

<style>
    .stats {
        --size: clamp(1rem, 1.3vw, 1.25rem);
        display: grid;
        grid-template-columns: repeat(3, auto);
        align-items: baseline;
        justify-items: end;
        gap: 0 1.25em;
        margin: -8px -12px;
        padding: 8px 12px;
        border-radius: 14px;
        font-size: var(--size);
        line-height: 1.6;
        white-space: nowrap;
    }

    @media (hover: hover) {
        .stats:hover {
            background: var(--hover);
        }
    }

    .now-head {
        grid-column: 2;
    }

    .label {
        font-family: var(--ui);
        font-size: 0.875em;
        color: var(--muted);
    }

    .time {
        font-family: var(--times);
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.06em * var(--times-tight));
    }

    .best {
        font-weight: 400;
        color: var(--muted);
    }

    @media (max-width: 600px), (max-height: 500px) {
        .stats {
            --size: 0.9375rem;
            column-gap: 1em;
            line-height: 1.5;
        }
    }
</style>
