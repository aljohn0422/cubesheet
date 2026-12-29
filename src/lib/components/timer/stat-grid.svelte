<script lang="ts">
    import { formatResult, type SessionStats } from "$lib/timer/stats";

    let { stats }: { stats: SessionStats | undefined } = $props();

    const cells = $derived([
        { label: "單次", now: stats?.last ?? null, best: stats?.best ?? null },
        { label: "ao5", now: stats?.ao5 ?? null, best: stats?.bestAo5?.average ?? null },
        { label: "ao12", now: stats?.ao12 ?? null, best: stats?.bestAo12?.average ?? null },
    ]);
</script>

<a href="/timer/results" class="stats" aria-label="看全部 {stats?.count ?? 0} 次成績">
    {#each cells as cell (cell.label)}
        <span class="stat">
            <span class="label">{cell.label}</span>
            <span class="now">{formatResult(cell.now)}</span>
            <span class="best label" class:invisible={cell.best === null}>最佳 {formatResult(cell.best)}</span>
        </span>
    {/each}
</a>

<style>
    .stats {
        width: fit-content;
        margin: 0 auto;
        padding: 12px 0;
        display: grid;
        grid-template-columns: repeat(3, clamp(140px, 14vw, 200px));
        border-radius: 14px;
    }

    .stats:hover {
        background: var(--hover);
    }

    .stat {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        white-space: nowrap;
    }

    .label {
        font: 400 0.9375rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }

    .now {
        font: 500 calc(clamp(22px, 2.1vw, 30px) * var(--scale)) / 1.1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.06em * var(--tight));
    }

    @media (min-width: 601px) and (max-height: 500px) {
        .stats {
            padding: 4px 0;
        }

        .stat {
            gap: 2px;
        }

        .best {
            display: none;
        }
    }
</style>
