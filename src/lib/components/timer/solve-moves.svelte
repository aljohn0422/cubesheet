<script lang="ts">
    import { solutionText, verdict, type Reading } from "$lib/timer/solver";

    interface Props {
        reading: Reading;
        timeMs: number | null;
    }

    let { reading, timeMs }: Props = $props();

    const answer = $derived(reading.state === "done" ? reading.answer : null);
    const count = $derived(answer?.solution?.length ?? 0);
    const tps = $derived(timeMs ? (count / (timeMs / 1000)).toFixed(1) : null);
    const warning = $derived(answer ? verdict(answer) : "");

    let copied = $state(false);

    async function copy() {
        if (!answer) return;
        try {
            await navigator.clipboard.writeText(solutionText(answer));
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
            <p class="label">{count} 步{tps ? `，${tps} TPS` : ""}</p>
            <button type="button" class="turns" title="點一下複製" aria-label="複製解法 {solutionText(answer)}" onclick={copy}>{solutionText(answer)}</button>
            {#if copied}<p class="label">已複製</p>{:else if warning}<p class="label warning">{warning}</p>{/if}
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
        gap: 8px;
        width: clamp(200px, 25vw, 400px);
        color: var(--ink);
        transition: opacity 0.2s;
    }
    .turns {
        text-align: left;
        font: 500 clamp(14px, 1.15vw, 17px) / 1.6 var(--mono);
        letter-spacing: calc(-0.03em * var(--tight));
        overflow-wrap: break-word;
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
</style>
