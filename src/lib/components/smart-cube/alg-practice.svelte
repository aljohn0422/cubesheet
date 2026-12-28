<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { RotateCcw, Volume2, VolumeX } from "lucide-svelte";
    import CubeConnector from "./cube-connector.svelte";
    import LiveCube from "./live-cube.svelte";
    import { AlgPractice, type TurnResult } from "$lib/smart-cube/alg-practice";
    import { algTokens, moveWords, readToken } from "$lib/smart-cube/alg-steps";
    import type { Face } from "$lib/smart-cube/orientation";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { COLOR_NAMES, holdName, smartCube, SOLVED } from "$lib/smart-cube/session.svelte";
    import { allowSound, playFinished, playRight, playWrong } from "$lib/smart-cube/sounds";
    import { practiceSettings } from "$lib/smart-cube/practice-settings.svelte";

    let { alg }: { alg: string } = $props();

    const FRONTS: Face[] = ["B", "R", "F", "L"];
    const MAX_UNDO = 4;

    const practice = untrack(() => new AlgPractice(alg, practiceSettings.front));
    const tokens = $derived(algTokens(alg));

    let cube = $state<LiveCube>();
    let shown = $state.raw(read());
    let last = $state<TurnResult | null>(null);
    let mistaken = $state<TurnResult>("wrong");

    function read() {
        return {
            step: practice.step,
            at: practice.step.tokens[0],
            undo: practice.undo.map((turn) => ({ ...turn, face: practice.playerFace(turn.face) })),
            left: practice.left?.map((turn) => ({ ...turn, face: practice.playerFace(turn.face) })) ?? null,
            hold: practice.hold,
            times: practice.times,
            streak: practice.streak,
            started: practice.started,
            insideSlice: practice.insideSlice,
        };
    }

    const connected = $derived(smartCube.status === "connected");
    const off = $derived(shown.undo.length > 0);
    const words = $derived.by(() => {
        const next = off ? shown.undo.slice(0, 1) : shown.left;
        const moves = next
            ? next.map(({ face, quarters }) => ({ base: face as string, quarters }))
            : shown.step.tokens.map((index) => readToken(tokens[index]));
        return moves.map(({ base, quarters }) => moveWords(base, quarters)).join("，");
    });
    const notice = $derived.by(() => {
        if (shown.undo.length > MAX_UNDO) return "差太多步了，按「從頭來」再試一次";
        if (off && last === "back") return "剛剛退了一步，再轉回去";
        if (off && shown.at === 0 && shown.hold.up === "D" && mistaken === "wrong") {
            return `轉錯了，先轉回來，再看看是不是${COLOR_NAMES[shown.hold.front]}色朝自己`;
        }
        if (off) return mistaken === "reversed" ? "轉反了，先轉回來" : "轉錯了，先轉回來";
        if (last === "finished") return shown.streak > 0 ? "做對了！再來一次" : "完成了！再一次，試試看都不轉錯";
        if (last === "undone") return "很好，繼續";
        if (shown.insideSlice) return "繼續把這一步轉完";
        return shown.started ? "下一步" : "第一步";
    });

    function refresh() {
        shown = read();
        cube?.orient(practice.view);
        cube?.demonstrate(shown.undo.length > MAX_UNDO ? [] : practice.demonstration);
    }

    function restart() {
        practice.restart();
        last = null;
        refresh();
    }

    function useFront(front: Face) {
        practiceSettings.front = front;
        practice.useHold("D", front);
        last = null;
        refresh();
    }

    function receive(message: CubeMessage) {
        cube?.show(message.facelets, message.moves.at(-1)?.move ?? null);
        let heard: TurnResult | null = null;
        for (const { move } of message.moves) {
            const wasOff = practice.undo.length > 0;
            const result = practice.turn(move);
            if (!wasOff && (result === "wrong" || result === "reversed")) mistaken = result;
            last = result;
            if (heard !== "wrong") heard = result === "reversed" ? "wrong" : result;
        }
        if (message.moves.length > 0 && message.facelets === SOLVED && practice.undo.length > 0) {
            practice.restart();
            last = null;
        }
        if (practice.hold.up === "D") practiceSettings.front = practice.hold.front;
        if (practiceSettings.sound) {
            if (heard === "wrong") playWrong();
            else if (heard === "finished") playFinished();
            else if (heard === "right" || heard === "undone") playRight();
        }
        refresh();
    }

    function toggleSound() {
        practiceSettings.sound = !practiceSettings.sound;
        allowSound();
    }

    onMount(() => {
        allowSound();
        return smartCube.listen({ onturn: receive, onconnect: restart });
    });

    $effect(() => {
        if (cube) untrack(refresh);
    });
</script>

<svelte:window onpointerdown={allowSound} />

{#if !connected}
    <p class="leading-7">連上智能方塊後，每轉一步都會告訴你對不對，轉錯會教你轉回來。</p>
    <div><CubeConnector quick /></div>
{:else}
    <p class="alg flex flex-wrap justify-center gap-x-1 gap-y-1 text-lg" data-testid="practice-alg">
        {#each tokens as token, i}
            <span
                class="rounded-md px-1.5 {shown.step.tokens.includes(i)
                    ? off
                        ? 'text-errata underline decoration-2 underline-offset-4'
                        : 'bg-brand'
                    : i < shown.at
                      ? 'text-fg-2'
                      : ''}">{token}</span
            >
        {/each}
    </p>

    <div
        class="rounded-lg px-4 py-3 text-center {off ? 'bg-errata text-white' : last === 'finished' ? 'bg-brand-soft' : 'bg-soft'}"
        role="status"
        data-testid="practice-notice"
    >
        <p class="text-sm font-semibold">{notice}</p>
        {#if shown.undo.length <= MAX_UNDO}
            <p class="mt-0.5 text-balance text-xl font-semibold leading-8">{words}</p>
        {/if}
    </div>

    <div class="mx-auto w-full max-w-64">
        <LiveCube bind:this={cube} facelets={smartCube.facelets} label="示範：{words}" />
    </div>

    <div role="radiogroup" aria-label="朝自己的顏色" class="flex items-center justify-center gap-1">
        <span class="mr-1 text-sm text-fg-2" aria-hidden="true">黃色朝上，朝自己的是</span>
        {#each FRONTS as front}
            {@const chosen = shown.hold.up === "D" && shown.hold.front === front}
            <button
                type="button"
                role="radio"
                aria-checked={chosen}
                class="min-h-11 min-w-10 rounded-full text-sm {chosen ? 'bg-brand font-semibold text-fg' : 'text-fg-2 hover:bg-mute'}"
                onclick={() => useFront(front)}>{COLOR_NAMES[front]}</button
            >
        {/each}
    </div>
    {#if shown.hold.up !== "D"}
        <p class="text-center text-sm text-fg-2">看起來你是{holdName(shown.hold.up, shown.hold.front)}</p>
    {/if}

    <div class="flex items-center justify-between gap-3 border-t border-divider pt-3">
        <p class="text-sm tabular-nums text-fg-2" data-testid="practice-count">
            <span class="inline-block">完成 {shown.times} 次</span>
            <span class="ml-1 inline-block">連續做對 <span class="font-semibold text-fg">{shown.streak}</span> 次</span>
        </p>
        <div class="flex shrink-0 gap-2">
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
    </div>
{/if}
