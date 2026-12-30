<script lang="ts">
    import { stageSplits } from "$lib/timer/stages";
    import { formatMs } from "$lib/timer/stats";

    let { stages, timeMs }: { stages: number[]; timeMs: number } = $props();

    const splits = $derived(stageSplits(stages, timeMs));
    const long = $derived(timeMs >= 60000);
    const text = (ms: number | null) => (ms === null ? "—" : formatMs(ms));
</script>

<table class="stages" class:long aria-label="分段時間">
    <thead>
        <tr>
            <th scope="col">Cross</th>
            <th scope="colgroup" colspan="4"><span class="group">F2L <b>{text(splits.f2l)}</b></span></th>
            <th scope="col">OLL</th>
            <th scope="col">PLL</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>{text(splits.cross)}</td>
            {#each splits.pairs as pair, i (i)}<td>{text(pair)}</td>{/each}
            <td>{text(splits.oll)}</td>
            <td>{text(splits.pll)}</td>
        </tr>
    </tbody>
</table>

<style>
    .stages {
        width: 100%;
        table-layout: fixed;
        border-collapse: collapse;
        text-align: center;
        white-space: nowrap;
    }

    th,
    td {
        padding: 0;
    }

    th {
        vertical-align: top;
        font: 500 0.8125rem/1.25rem var(--ui);
        color: var(--muted);
    }

    .group {
        display: block;
        margin: 0 6px;
        border-bottom: 1px solid var(--line);
    }

    td,
    b {
        font-family: var(--mono);
        line-height: 1;
        font-weight: 500;
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--tight));
        color: var(--ink);
    }

    td {
        padding-top: 4px;
        font-size: 0.9375rem;
        line-height: 1.5rem;
    }

    @media (max-width: 359px) {
        td {
            font-size: 0.8125rem;
        }
    }

    .long td {
        font-size: 0.75rem;
    }
</style>
