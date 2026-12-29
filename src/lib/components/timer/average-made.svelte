<script lang="ts">
    import { onMount } from "svelte";
    import { ChevronDown } from "lucide-svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import { averageText, dateLabel, type AverageView, type RecordSize } from "$lib/timer/history";
    import { formatResult, formatSolve } from "$lib/timer/stats";

    let { view, onpick, onclose, onpast }: { view: AverageView; onpick: (id: string) => void; onclose: () => void; onpast?: (n: RecordSize) => void } = $props();

    const time = $derived(formatResult(view.value));
    const long = $derived(view.made.some(({ row, trimmed }) => formatSolve(row.solve).length + (trimmed ? 2 : 0) > 8));
    const days = $derived.by(() => {
        const first = dateLabel(view.made[0].row.solve.createdAt);
        const last = dateLabel(view.made[view.made.length - 1].row.solve.createdAt);
        return first === last ? last : `${first} – ${last}`;
    });

    let copied = $state(false);
    let copiedTimer: ReturnType<typeof setTimeout> | undefined;

    async function copy() {
        try {
            await navigator.clipboard.writeText(averageText(view));
        } catch {
            return;
        }
        copied = true;
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copied = false), 1500);
    }

    onMount(() => () => clearTimeout(copiedTimer));
</script>

<div class="top">
    <span>{view.title} · {days}</span>
    <button type="button" class="tool-button close" aria-label="收起" onclick={onclose}><ChevronDown class="size-5" aria-hidden="true" /></button>
</div>
<div class="main">
    <span class="time"><BigTime text={time} /></span>
    {#if onpast}<button type="button" class="text-button past" onclick={() => onpast(view.n)}>歷次紀錄</button>{/if}
    <button type="button" class="text-button strong" aria-label="複製這 {view.n} 次的時間和打亂" onclick={copy}><span role="status">{copied ? "已複製" : "複製"}</span></button>
</div>
<ol class:long aria-label="{view.title} 的 {view.n} 次">
    {#each view.made as { row, trimmed } (row.solve.id)}
        {@const text = formatSolve(row.solve)}
        <li>
            <button type="button" class:muted={trimmed} aria-label="第 {row.number} 次，{text}{trimmed ? '，不計入' : ''}" onclick={() => onpick(row.solve.id)}
                >{trimmed ? `(${text})` : text}</button
            >
        </li>
    {/each}
</ol>

<style>
    .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font: 500 13px/20px var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }

    .close {
        margin: -12px -12px -12px 0;
    }

    .main {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .main .strong {
        margin-right: -10px;
    }

    .main .past {
        margin-left: auto;
    }

    .time {
        font: 500 clamp(28px, 8.72vw, 34px) / 44px var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.06em;
        white-space: nowrap;
    }

    ol {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        max-height: min(286px, 40dvh);
        margin: 0 -10px;
        overflow-y: auto;
        overscroll-behavior: contain;
        font: 500 clamp(12px, 3.7vw, 14px) / 1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        white-space: nowrap;
    }

    ol.long {
        grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    li button {
        width: 100%;
        height: 44px;
        padding-left: 10px;
        text-align: left;
        border-radius: 8px;
    }

    li button:focus-visible {
        outline-offset: -2px;
    }

    @media (hover: hover) and (pointer: fine) {
        li button:hover {
            background: var(--hover);
        }
    }

    @media (min-width: 1040px) {
        ol {
            max-height: calc(100dvh - 240px);
        }
    }
</style>
