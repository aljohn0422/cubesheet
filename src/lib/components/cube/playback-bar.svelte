<script lang="ts">
    import type { Snippet } from "svelte";
    import { Pause, Play, RotateCcw, SkipForward, StepBack, StepForward } from "lucide-svelte";
    import type { Playback } from "$lib/cube/playback.svelte";

    let {
        playback,
        labels = {},
        previous,
        next,
    }: {
        playback: Playback;
        labels?: { reset?: string; play?: string; finish?: string };
        previous?: Snippet;
        next?: Snippet;
    } = $props();

    const finish = $derived(labels.finish ?? "跳到最後");
</script>

<div class="flex items-center justify-center gap-2" role="group" aria-label="播放控制">
    <button type="button" class="icon-button" aria-label={labels.reset ?? "從頭開始"} onclick={() => playback.reset()}>
        <RotateCcw class="size-5" aria-hidden="true" />
    </button>
    {@render previous?.()}
    <button
        type="button"
        class="icon-button"
        aria-label="上一步"
        aria-disabled={playback.atStart}
        onclick={() => playback.step(-1)}
    >
        <StepBack class="size-5" aria-hidden="true" />
    </button>
    <button
        type="button"
        class="icon-button-brand size-14"
        aria-label={playback.playing ? "暫停" : (labels.play ?? "播放")}
        data-autofocus
        onclick={() => playback.toggle()}
    >
        {#if playback.playing}
            <Pause class="size-6" fill="currentColor" aria-hidden="true" />
        {:else}
            <Play class="size-6 translate-x-0.5" fill="currentColor" aria-hidden="true" />
        {/if}
    </button>
    <button type="button" class="icon-button" aria-label="下一步" aria-disabled={playback.atEnd} onclick={() => playback.step(1)}>
        <StepForward class="size-5" aria-hidden="true" />
    </button>
    {#if next}
        {@render next()}
    {:else}
        <button
            type="button"
            class="icon-button"
            aria-label={finish}
            title={finish}
            aria-disabled={playback.atEnd}
            onclick={() => playback.finish()}
        >
            <SkipForward class="size-5" aria-hidden="true" />
        </button>
    {/if}
</div>
