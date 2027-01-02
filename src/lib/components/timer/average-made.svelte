<script lang="ts">
    import { onMount } from "svelte";
    import { ChevronDown } from "lucide-svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import { unbroken } from "$lib/timer/events";
    import { averageText, dateLabel, type AverageView, type RecordSize } from "$lib/timer/history";
    import { formatResult, formatSolve } from "$lib/timer/stats";

    let { view, onpick, onclose, onpast }: { view: AverageView; onpick: (id: string) => void; onclose: () => void; onpast?: (n: RecordSize) => void } = $props();

    const time = $derived(formatResult(view.value));
    const widest = $derived(Math.max(...view.made.map(({ row, trimmed }) => formatSolve(row.solve).length + (trimmed ? 1 : 0))));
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
<ol aria-label="{view.title} 的 {view.n} 次" style:--number="{String(view.n).length}ch" style:--time="{widest}ch">
    {#each view.made as { row, trimmed }, i (row.solve.id)}
        {@const text = formatSolve(row.solve)}
        <li>
            <button type="button" aria-label="第 {i + 1} 次，{text}{trimmed ? '，不計入' : ''}，打亂 {row.solve.scramble}" onclick={() => onpick(row.solve.id)}>
                <span class="number">{i + 1}</span>
                <span class="solve" class:muted={trimmed}>{#if trimmed}<span class="open">(</span>{text}){:else}{text}{/if}</span>
                <span class="scramble">{unbroken(row.solve.scramble)}</span>
            </button>
        </li>
    {/each}
</ol>

<style>
    .top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        font: 500 0.8125rem/1.25rem var(--ui);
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
        font: 500 clamp(28px, 8.72vw, 34px) / 2.75rem var(--times);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.06em * var(--times-tight));
        white-space: nowrap;
    }

    ol {
        max-height: min(420px, 48dvh);
        margin: 0 -10px;
        overflow-y: auto;
        overscroll-behavior: contain;
        font: 500 0.9375rem/1.25rem var(--times);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.05em * var(--times-tight));
    }

    li button {
        display: grid;
        width: 100%;
        min-height: 44px;
        grid-template-columns: var(--number) calc(var(--time) * 0.94) minmax(0, 1fr);
        column-gap: 16px;
        align-items: baseline;
        padding: 7px 10px;
        border-radius: 8px;
        text-align: left;
    }

    .number {
        font-size: 0.8125rem;
        color: var(--muted);
    }

    .solve {
        position: relative;
        white-space: nowrap;
    }

    .open {
        position: absolute;
        right: 100%;
    }

    .scramble {
        font-family: var(--mono);
        letter-spacing: calc(-0.05em * var(--tight));
        font-size: 0.75rem;
        text-wrap: balance;
        color: var(--muted);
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
            max-height: max(280px, 100dvh - 520px);
        }
    }
</style>
