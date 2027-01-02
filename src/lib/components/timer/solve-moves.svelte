<script lang="ts">
    import MoveCount from "$lib/components/move-count.svelte";
    import SolveReplay from "$lib/components/timer/solve-replay.svelte";
    import SolveTempo from "$lib/components/timer/solve-tempo.svelte";
    import { isTurn, outsideOf, sidesOf, solutionText, stagesOf, startOf, turnsOnly, verdict, type Reading } from "$lib/timer/solver";

    interface Props {
        reading: Reading;
        timeMs: number | null;
        scramble: string;
    }

    let { reading, timeMs, scramble }: Props = $props();

    const answer = $derived(reading.state === "done" ? reading.answer : null);
    const made = $derived(answer ? turnsOnly(answer) : { turns: [], times: [] });
    const count = $derived(made.turns.length);
    const tps = $derived(timeMs ? (count / (timeMs / 1000)).toFixed(1) : null);
    const stages = $derived(answer && timeMs ? stagesOf(answer, timeMs) : []);
    const start = $derived(answer ? startOf(answer, scramble) : "");
    const text = $derived(answer ? solutionText(answer, start) : "");
    const whole = $derived(stages.length ? stages : [{ name: "解法", turns: answer?.solution ?? [], count, seconds: 0 }]);
    const outside = $derived(outsideOf(answer?.seen, timeMs ?? 0));
    const warning = $derived(answer ? verdict(answer) : "");

    let active = $state<string | null>(null);
    let replaying = $state(false);
    let copied = $state(false);

    async function copy() {
        if (!answer) return;
        try {
            await navigator.clipboard.writeText(text);
            copied = true;
            setTimeout(() => (copied = false), 1500);
        } catch {
            copied = false;
        }
    }
</script>

{#if reading.state === "working" || reading.state === "failed" || answer}
    <section class="moves" aria-label="這次的解法" aria-live="polite">
        {#if answer}
            <p class="label"><MoveCount moves={count} />{tps ? ` ${tps} TPS` : ""}<button type="button" class="replay" onclick={() => (replaying = true)}>播放</button></p>
            {#if stages.length && answer.times && timeMs}
                <div class="chart"><SolveTempo stages={stages.map((stage) => ({ ...stage, turns: stage.turns.filter(isTurn) }))} times={made.times} seconds={timeMs / 1000} outside={outside.spans} bind:active /></div>
            {/if}
            <button type="button" class="turns" aria-label="複製解法 {text}" onclick={copy}>
                {#if stages.length}
                    <span class="stage"><span class="name">打亂</span><span class="alg wide" class:warning={answer.same === false}>{start}</span></span>
                    {#if answer.hold}<span class="stage"><span class="name">起手</span><span class="alg">{answer.hold}</span></span>{/if}
                    {#each stages as stage (stage.name)}
                        <span class="stage" class:dim={active !== null && active !== stage.name} role="presentation" onpointerenter={() => (active = stage.name)} onpointerleave={() => (active = null)}>
                            <span class="name">{stage.name}</span>
                            <span class="alg">{stage.turns.join(" ")}</span>
                            <span class="cost"><MoveCount moves={stage.count} /></span>
                            <span class="cost">{stage.seconds.toFixed(2)}</span>
                        </span>
                    {/each}
                {:else}
                    {text}
                {/if}
            </button>
            {#if copied}<p class="label">已複製</p>{:else if answer.off === 0}<p class="label">和智能方塊一致</p>{:else if warning}<p class="label warning">{warning}</p>{/if}
            {#if outside.seconds}<p class="label warning">{sidesOf(outside.edges)}出鏡 {outside.seconds.toFixed(1)} 秒</p>{/if}
            {#if replaying}<SolveReplay scramble={start} hold={answer.hold ?? ""} stages={whole} times={answer.times ?? []} seconds={(timeMs ?? 0) / 1000} onclose={() => (replaying = false)} />{/if}
        {:else if reading.state === "working"}
            <p class="label">正在算解法</p>
        {:else}
            <p class="label">這次看不出解法</p>
        {/if}
    </section>
{/if}

<style>
    .moves {
        position: absolute;
        left: clamp(20px, 4vw, 48px);
        bottom: clamp(28px, 5vh, 56px);
        z-index: 2;
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 8px;
        width: clamp(190px, 28vw, 480px);
        color: var(--ink);
        transition: opacity 0.2s;
    }
    .turns {
        text-align: left;
        font: 500 clamp(14px, 1.15vw, 17px) / 1.6 var(--mono);
        letter-spacing: calc(-0.03em * var(--tight));
        overflow-wrap: break-word;
    }
    .stage {
        display: grid;
        grid-template-columns: 3.5rem minmax(0, 1fr) 2.25rem 2.25rem;
        column-gap: 8px;
        align-items: baseline;
    }
    .stage + .stage {
        padding-top: 4px;
    }
    .stage {
        transition: opacity 0.15s;
    }
    .wide {
        grid-column: 2 / -1;
    }
    .replay {
        margin-left: 12px;
        min-height: 32px;
        color: var(--ink);
        text-decoration: underline;
        text-underline-offset: 4px;
    }
    .dim {
        opacity: 0.35;
    }
    .name,
    .cost {
        font: 400 0.875rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        letter-spacing: 0;
        color: var(--muted);
    }
    .cost {
        text-align: right;
        white-space: nowrap;
    }
    .label {
        margin: 0;
        font: 400 0.9375rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }
    .warning {
        color: var(--danger);
    }
    @media (max-width: 600px) {
        .chart {
            display: none;
        }
    }
    @media (max-width: 1100px) {
        .moves {
            width: clamp(190px, 24vw, 264px);
        }
        .stage {
            grid-template-columns: minmax(0, 1fr) auto 2.25rem;
        }
        .alg {
            grid-area: 2 / 1 / 3 / -1;
        }
    }
</style>
