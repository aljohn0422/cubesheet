<script lang="ts">
    import { liveNote, type Live } from "$lib/timer/solver";

    interface Props {
        live: Live;
        over: boolean;
    }

    let { live, over }: Props = $props();

    const note = $derived(over ? "正在算解法" : liveNote(live));
</script>

<section class="live" class:over aria-label="目前認出的步驟">
    {#if live.words.length}
        <p class="words">
            {#each live.words as word, i (i)}<span class:newest={i === live.words.length - 1}>{word}</span>{" "}{/each}
        </p>
    {/if}
    {#if note}<p class="note">{note}</p>{/if}
</section>

<style>
    .live {
        position: absolute;
        left: clamp(20px, 4vw, 48px);
        bottom: clamp(28px, 5vh, 56px);
        z-index: 2;
        display: grid;
        gap: 8px;
        width: clamp(190px, 28vw, 480px);
        color: var(--ink);
        pointer-events: none;
    }
    @media (max-width: 600px) {
        .live {
            right: 20px;
            bottom: auto;
            top: max(84px, env(safe-area-inset-top));
            width: auto;
        }
    }
    p {
        margin: 0;
    }
    .words {
        font: 500 clamp(16px, 1.5vw, 22px) / 1.6 var(--mono);
        letter-spacing: calc(-0.03em * var(--tight));
    }
    span {
        display: inline-block;
        color: var(--muted);
    }
    .newest {
        color: var(--ink);
    }
    .over .newest {
        color: var(--muted);
    }
    .note {
        font: 400 0.9375rem/1.25rem var(--ui);
        color: var(--muted);
    }
</style>
