<script lang="ts">
    import { bestRow, isTime, RECORD_SIZES, sizeName, valueOf, type RecordSize, type Row } from "$lib/timer/history";
    import { formatResult } from "$lib/timer/stats";

    let { rows, large, on, onopen }: { rows: Row[]; large: RecordSize | null; on: RecordSize | null; onopen: (n: RecordSize, from: HTMLElement) => void } = $props();

    const long = $derived(rows.some((r) => isTime(r.result) && r.result >= 60000));
    const records = $derived(
        RECORD_SIZES.map((n) => {
            const best = bestRow(rows, (row) => valueOf(row, n));
            const last = rows.at(-1);
            return { n, best: best && valueOf(best, n), now: last ? valueOf(last, n) : null };
        }),
    );
</script>

<section class="records" class:long aria-label="最佳成績">
    {#each records as { n, best, now } (n)}
        <button
            type="button"
            class:on={on === n}
            disabled={best === null}
            aria-pressed={on === n}
            aria-label="最佳{n === 1 ? '' : ' '}{sizeName(n)} {formatResult(best)}，目前 {formatResult(now)}，看歷次紀錄"
            onclick={(e) => onopen(n, e.currentTarget)}
        >
            <span class="label">{sizeName(n)}</span>
            <span class="best">{formatResult(best)}</span>
            {#if n !== large && now !== null}<span class="label"><span class="word">目前</span><span class="now">{formatResult(now)}</span></span>{/if}
        </button>
    {/each}
</section>

<style>
    section {
        display: grid;
        grid-template-columns: repeat(4, var(--track));
        justify-content: space-between;
        margin-top: 24px;
    }

    button {
        display: grid;
        align-content: start;
        justify-self: start;
        gap: 3px;
        margin: 0 -8px;
        padding: 8px;
        border-radius: 10px;
        text-align: left;
        white-space: nowrap;
    }

    button.on {
        background: var(--hover);
    }

    .label {
        font: 500 13px/18px var(--ui);
        color: var(--muted);
    }

    .best {
        font: 600 17px/24px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.05em;
        color: var(--best);
    }

    button:disabled .best {
        font-weight: 500;
        color: var(--muted);
    }

    .now {
        font: 500 13px/18px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.05em;
    }

    .word {
        margin-right: 3px;
    }

    @media (max-width: 389px) {
        .long .best {
            font-size: 14px;
        }

        .long .word {
            display: none;
        }
    }

    @media (hover: hover) and (pointer: fine) {
        button:not(:disabled):hover {
            background: var(--hover);
        }
    }
</style>
