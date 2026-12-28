<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { RotateCcw, Volume2, VolumeX } from "lucide-svelte";
    import CubeConnector from "./cube-connector.svelte";
    import SpeedPicker from "$lib/components/cube/speed-picker.svelte";
    import LiveCube from "./live-cube.svelte";
    import { AlgPractice } from "$lib/smart-cube/alg-practice";
    import { algTokens, moveWords, readToken } from "$lib/smart-cube/alg-steps";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { SOLVED } from "$lib/smart-cube/faces";
    import { smartCube } from "$lib/smart-cube/session.svelte";
    import { allowSound, playFinished, playRight, playWrong, restSound } from "$lib/smart-cube/sounds";
    import { practiceSettings } from "$lib/smart-cube/practice-settings.svelte";

    let { alg }: { alg: string } = $props();

    const SOUNDS = { right: playRight, wrong: playWrong, finished: playFinished };

    const practice = untrack(() => new AlgPractice(alg));
    const tokens = $derived(algTokens(alg));

    let cube = $state<LiveCube>();
    let shown = $state.raw(read());

    function read() {
        return {
            step: practice.step,
            mistake: practice.mistake,
            undo: practice.undo.map((turn) => ({ ...turn, face: practice.playerFace(turn.face) })),
            left: practice.left?.map((turn) => ({ ...turn, face: practice.playerFace(turn.face) })) ?? null,
        };
    }

    const connected = $derived(smartCube.status === "connected");
    const at = $derived(shown.step.tokens[0]);
    const off = $derived(shown.undo.length > 0);
    const words = $derived.by(() => {
        const next = off ? shown.undo.slice(0, 1) : shown.left;
        const moves = next
            ? next.map(({ face, quarters }) => ({ base: face as string, quarters }))
            : shown.step.tokens.map((index) => readToken(tokens[index]));
        return moves.map(({ base, quarters }) => moveWords(base, quarters)).join("，");
    });
    const notice = $derived.by(() => {
        if (shown.mistake === "lost") return "差太多了，從頭來";
        if (shown.mistake === "reversed") return "轉反了";
        if (shown.mistake === "wrong") return at === 0 ? "轉錯了，要藍色朝自己" : "轉錯了";
        return "";
    });

    function refresh() {
        shown = read();
        cube?.demonstrate(smartCube.facelets, practice.view, practice.demonstration, practiceSettings.speed);
    }

    function restart() {
        practice.restart();
        refresh();
    }

    function receive(message: CubeMessage) {
        const { heard, redraw } = practice.receive(message.moves, message.facelets === SOLVED);
        if (heard && practiceSettings.sound) SOUNDS[heard]();
        if (redraw) refresh();
        else shown = read();
    }

    function useSpeed(speed: number) {
        practiceSettings.speed = speed;
        refresh();
    }

    function wakeSound() {
        if (practiceSettings.sound) allowSound();
    }

    function toggleSound() {
        practiceSettings.sound = !practiceSettings.sound;
        if (practiceSettings.sound) allowSound();
        else restSound();
    }

    onMount(() => {
        wakeSound();
        const stop = smartCube.listen({ onturn: receive, onconnect: restart });
        return () => {
            stop();
            restSound();
        };
    });

    $effect(() => {
        if (cube) untrack(refresh);
    });
</script>

<svelte:window onpointerdown={wakeSound} />

{#if !connected}
    <div><CubeConnector quick /></div>
{:else}
    <p class="alg flex flex-wrap justify-center gap-x-1 gap-y-1 text-lg" data-testid="practice-alg">
        {#each tokens as token, i}
            {@const [, open, move, close] = /^(\(*)(.*?)(\)*)$/.exec(token)!}
            <span class="whitespace-nowrap"
                >{open}<span
                    class="rounded-md px-1.5 {shown.step.tokens.includes(i)
                        ? off
                            ? 'text-errata underline decoration-2 underline-offset-4'
                            : 'bg-brand'
                        : i < at
                          ? 'text-fg-2'
                          : ''}"
                    data-current={shown.step.tokens.includes(i) || undefined}>{move}</span
                >{close}</span
            >
        {/each}
    </p>

    <div class="flex min-h-11 items-center justify-center" role="status" data-testid="practice-notice">
        {#if notice}
            <p class="w-full text-balance rounded-lg bg-errata px-4 py-2 text-center font-semibold text-white">
                {notice}
            </p>
        {/if}
    </div>

    <div class="mx-auto w-full max-w-64">
        <LiveCube bind:this={cube} initialFacelets={smartCube.facelets} label="黃色朝上，藍色朝自己。示範：{words}" />
    </div>

    <SpeedPicker value={practiceSettings.speed} onselect={useSpeed} />

    <div class="flex justify-end gap-2 border-t border-divider pt-3">
        <button type="button" class="icon-button" onclick={toggleSound} aria-label="聲音" aria-pressed={practiceSettings.sound}>
            {#if practiceSettings.sound}
                <Volume2 class="size-5" aria-hidden="true" />
            {:else}
                <VolumeX class="size-5" aria-hidden="true" />
            {/if}
        </button>
        <button type="button" class="button-alt" onclick={restart}>
            <RotateCcw class="size-4" aria-hidden="true" />
            從頭來
        </button>
    </div>
{/if}
