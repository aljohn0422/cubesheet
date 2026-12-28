<script lang="ts">
    import { Pause, Play, RotateCcw, StepBack, StepForward } from "lucide-svelte";
    import { algTokens } from "$lib/cube/alg-steps";
    import { Playback } from "$lib/cube/playback.svelte";
    import AlgCube from "./alg-cube.svelte";
    import AlgLine from "./alg-line.svelte";
    import SpeedPicker from "./speed-picker.svelte";

    let { alg, setup, stickers }: { alg: string; setup: string; stickers: string } = $props();

    const playback = new Playback();
    const tokens = $derived(algTokens(alg));
</script>

<div class="flex w-full flex-col items-center gap-3">
    <div class="dialog-cube">
        <AlgCube {playback} {setup} {alg} {stickers} />
    </div>

    <div class="flex items-center gap-2" role="group" aria-label="播放控制">
        <button type="button" class="icon-button" onclick={() => playback.reset()} aria-label="從頭開始">
            <RotateCcw class="size-5" aria-hidden="true" />
        </button>
        <button
            type="button"
            class="icon-button"
            onclick={() => playback.step(-1)}
            aria-disabled={playback.atStart}
            aria-label="上一步"
        >
            <StepBack class="size-5" aria-hidden="true" />
        </button>
        <button
            type="button"
            class="icon-button-brand w-14"
            onclick={() => playback.toggle()}
            aria-label={playback.playing ? "暫停" : "播放"}
            data-autofocus
        >
            {#if playback.playing}
                <Pause class="size-5" fill="currentColor" aria-hidden="true" />
            {:else}
                <Play class="size-5 translate-x-px" fill="currentColor" aria-hidden="true" />
            {/if}
        </button>
        <button
            type="button"
            class="icon-button"
            onclick={() => playback.step(1)}
            aria-disabled={playback.atEnd}
            aria-label="下一步"
        >
            <StepForward class="size-5" aria-hidden="true" />
        </button>
    </div>

    <div class="w-full rounded-lg bg-soft px-2 py-2.5 max-sm:text-lg">
        <AlgLine {tokens} current={playback.atEnd ? [] : [playback.move]} onpick={(move) => playback.goTo(move)} />
    </div>

    <SpeedPicker value={playback.speed} onselect={(speed) => (playback.speed = speed)} />
</div>
