<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { Eye, EyeOff, Lightbulb, RotateCcw, Volume2, VolumeX } from "lucide-svelte";
    import CubeConnector from "./cube-connector.svelte";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import SpeedPicker from "$lib/components/cube/speed-picker.svelte";
    import LiveCube from "$lib/components/cube/live-cube.svelte";
    import type { Mistake } from "$lib/components/cube/mistake-sign.svelte";
    import { AlgPractice } from "$lib/smart-cube/alg-practice";
    import { algTokens, moveWords, readToken } from "$lib/cube/alg-steps";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { SOLVED } from "$lib/cube/faces";
    import { smartCube } from "$lib/smart-cube/session.svelte";
    import { allowSound, playFinished, playRight, playWrong, restSound } from "$lib/smart-cube/sounds";
    import { practiceSettings } from "$lib/smart-cube/practice-settings.svelte";

    let { alg }: { alg: string } = $props();

    const SOUNDS = { right: playRight, wrong: playWrong, finished: playFinished };
    const PRACTICE_CUBE = { up: "yellow", front: "blue", right: "red" } as const;

    const practice = untrack(() => new AlgPractice(alg));
    const tokens = $derived(algTokens(alg));

    let cube = $state<LiveCube>();
    let shown = $state.raw(read());
    let hinted = $state(false);

    function read() {
        const [undo] = practice.undo;
        const next = undo ? [undo] : practice.left;
        return {
            step: practice.step,
            mistake: practice.mistake,
            off: undo !== undefined,
            next: next?.map(({ face, quarters }) => ({ base: practice.playerFace(face) as string, quarters })),
        };
    }

    const connected = $derived(smartCube.status === "connected");
    const guided = $derived(!practiceSettings.fromMemory || hinted || shown.off);
    const at = $derived(shown.step.tokens[0]);
    const words = $derived(
        (shown.next ?? shown.step.tokens.map((index) => readToken(tokens[index])))
            .map(({ base, quarters }) => moveWords(base, quarters))
            .join("，"),
    );
    const hiddenFrom = $derived.by(() => {
        if (!practiceSettings.fromMemory) return Infinity;
        return hinted && !shown.off ? Math.max(...shown.step.tokens) + 1 : at;
    });
    const label = $derived(`黃色朝上，藍色朝自己。${guided ? `示範：${words}` : ""}`);
    const mistake = $derived.by((): Mistake | null => {
        if (shown.mistake === "lost") return { sign: "restart", words: "差太多了，從頭來" };
        if (shown.mistake === "reversed") return { sign: "wrong", words: "轉反了" };
        if (shown.mistake !== "wrong") return null;
        return at === 0 ? { sign: "wrong", words: "轉錯了，要藍色朝自己", cube: PRACTICE_CUBE } : { sign: "wrong", words: "轉錯了" };
    });

    function refresh() {
        shown = read();
        const parts = guided ? practice.demonstration : [];
        cube?.demonstrate(smartCube.facelets, practice.view, parts, practiceSettings.speed, shown.off);
    }

    function restart() {
        practice.restart();
        hinted = false;
        refresh();
    }

    function receive(message: CubeMessage) {
        const { step } = practice;
        const { heard, redraw } = practice.receive(message.moves, message.facelets === SOLVED);
        if (heard && practiceSettings.sound) SOUNDS[heard]();
        if (heard === "finished" || practice.step !== step) hinted = false;
        if (redraw) refresh();
        else shown = read();
    }

    function useSpeed(speed: number) {
        practiceSettings.speed = speed;
        refresh();
    }

    function toggleMemory() {
        practiceSettings.fromMemory = !practiceSettings.fromMemory;
        hinted = false;
        refresh();
    }

    function hint() {
        if (!shown.off) hinted = true;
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

<svelte:window onpointerup={wakeSound} />

{#if !connected}
    <CubeConnector />
{:else}
    <p class="dialog-alg" data-testid="practice-alg">
        <AlgText {alg} current={shown.step.tokens} mistake={shown.off} {hiddenFrom} />
    </p>

    <div class="dialog-cube">
        <LiveCube bind:this={cube} initialFacelets={smartCube.facelets} {mistake} {label} />
    </div>

    <div class="flex justify-center gap-2">
        <button
            type="button"
            class={shown.mistake === "lost" ? "icon-button-brand" : "icon-button"}
            onclick={restart}
            aria-label="從頭來"
            title="從頭來"
        >
            <RotateCcw class="size-5" aria-hidden="true" />
        </button>
        <button
            type="button"
            class="icon-button"
            onclick={toggleMemory}
            aria-label="自己轉"
            title="自己轉"
            aria-pressed={practiceSettings.fromMemory}
        >
            {#if practiceSettings.fromMemory}
                <EyeOff class="size-5" aria-hidden="true" />
            {:else}
                <Eye class="size-5" aria-hidden="true" />
            {/if}
        </button>
        <button type="button" class="icon-button" onclick={toggleSound} aria-label="聲音" title="聲音" aria-pressed={practiceSettings.sound}>
            {#if practiceSettings.sound}
                <Volume2 class="size-5" aria-hidden="true" />
            {:else}
                <VolumeX class="size-5" aria-hidden="true" />
            {/if}
        </button>
    </div>

    {#if practiceSettings.fromMemory}
        <button type="button" class="button-brand mx-auto" onclick={hint}>
            <Lightbulb class="size-5" aria-hidden="true" />提示
        </button>
    {:else}
        <SpeedPicker value={practiceSettings.speed} onselect={useSpeed} />
    {/if}
{/if}
