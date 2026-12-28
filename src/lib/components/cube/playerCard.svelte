<script lang="ts">
    import {
        Bluetooth,
        Pause,
        Play,
        RotateCcw,
        StepBack,
        StepForward,
    } from "lucide-svelte";
    import type { TwistyAlgViewer, TwistyPlayer } from "cubing/twisty";
    import "cubing/twisty";
    import { Playback } from "./playback.svelte";
    import SpeedPicker from "./speed-picker.svelte";
    import { onMount } from "svelte";

    let {
        alg,
        puzzle = "3x3x3",
        setup,
        anchor,
        mask = undefined as string | undefined,
        onpractise,
    }: {
        alg: string;
        puzzle?: string;
        setup: string;
        anchor: "start" | "end";
        mask?: string;
        onpractise?: () => void;
    } = $props();

    let twistyPlayer: TwistyPlayer;
    let playButton: HTMLButtonElement;

    onMount(() => {
        const dialog = playButton.closest("[role=dialog]");
        if (dialog?.contains(document.activeElement) && document.activeElement !== playButton) playButton.focus();
    });
    let algViewer: TwistyAlgViewer;
    let speed = $state(1);
    const playback = new Playback();

    $effect(() => {
        algViewer.twistyPlayer = twistyPlayer;
    });
</script>

<div class="flex w-full flex-col items-center gap-3">
    <twisty-player
        bind:this={twistyPlayer as any}
        use:playback.connect
        {alg}
        experimental-setup-anchor={anchor}
        experimental-setup-alg={setup}
        experimental-stickering-mask-orbits={mask}
        {puzzle}
        tempo-scale={speed}
        background="none"
        viewer-link="none"
        control-panel="none"
        style="width: 224px; height: 224px;"
    >
    </twisty-player>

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
            bind:this={playButton}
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
        {#if onpractise}
            <button type="button" class="icon-button" onclick={onpractise} aria-label="用智能方塊練習" title="用智能方塊練習">
                <Bluetooth class="size-5" aria-hidden="true" />
            </button>
        {/if}
    </div>

    <div class="w-full rounded-lg bg-soft px-4 py-2.5 alg text-center text-balance">
        <twisty-alg-viewer bind:this={algViewer as any}></twisty-alg-viewer>
    </div>

    <SpeedPicker value={speed} onselect={(value) => (speed = value)} />
</div>
