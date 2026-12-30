<script lang="ts">
    import { onMount, untrack } from "svelte";
    import { afterNavigate, goto } from "$app/navigation";
    import { page } from "$app/state";
    import { Bluetooth, BluetoothConnected, ChevronLeft, ChevronRight, RotateCcw, X } from "lucide-svelte";
    import FrostedGlass from "$lib/components/cards/frosted-glass.svelte";
    import DrawnTick from "$lib/components/drawn-tick.svelte";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import CubeConnector from "$lib/components/smart-cube/cube-connector.svelte";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { findCards, type Card } from "$lib/cards/catalog";
    import { shuffled } from "$lib/cards/deck";
    import { CaseAttempt } from "$lib/cards/goal";
    import { cards } from "$lib/cards/store.svelte";
    import { SOLVED } from "$lib/cube/faces";
    import type { CubeMessage } from "$lib/smart-cube/qiyi-protocol";
    import { smartCube } from "$lib/smart-cube/session.svelte";
    import { allowSound, playFinished, restSound } from "$lib/smart-cube/sounds";

    const NEXT_AFTER_MS = 1100;

    let round = $state.raw<Card[]>([]);
    let at = $state(0);
    let open = $state(false);
    let right = $state(false);
    let connecting = $state(false);
    let attempt: CaseAttempt | null = null;
    let cameFromSite = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const deckId = $derived(page.url.searchParams.get("deck"));
    const card = $derived(round.at(at));
    const over = $derived(round.length > 0 && at >= round.length);
    const connected = $derived(smartCube.status === "connected");

    function start() {
        round = shuffled(findCards(untrack(() => (deckId ? (cards.deck(deckId)?.cards ?? []) : cards.basket))));
        show(0);
    }

    function leave() {
        if (cameFromSite) history.back();
        else goto("/", { replaceState: true });
    }

    function show(index: number) {
        clearTimeout(timer);
        at = Math.max(0, Math.min(index, round.length));
        open = false;
        right = false;
        attempt = at < round.length ? new CaseAttempt(round[at].line.setup, round[at].stage) : null;
    }

    function receive({ moves, facelets }: CubeMessage) {
        if (!attempt || right || connecting) return;
        for (const move of moves) {
            if (!attempt.turn(move)) continue;
            right = true;
            open = true;
            playFinished();
            timer = setTimeout(() => show(at + 1), NEXT_AFTER_MS);
            return;
        }
        if (moves.length > 0 && facelets === SOLVED) attempt.restart();
    }

    function handleKey(event: KeyboardEvent) {
        if (connecting || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "ArrowRight" && !over) show(at + 1);
        else if (event.key === "ArrowLeft") show(at - 1);
        else if (event.key === "Escape") leave();
        else if (event.key === " " && event.target === document.body && card) {
            event.preventDefault();
            open = !open;
        }
    }

    afterNavigate(({ from }) => {
        cameFromSite ||= from !== null;
    });

    $effect(() => {
        if (connected) connecting = false;
    });

    onMount(() => {
        cards.prepare();
        start();
        if (round.length === 0) leave();
        const stop = smartCube.listen({ onturn: receive, onconnect: () => attempt?.restart() });
        return () => {
            clearTimeout(timer);
            stop();
            restSound();
        };
    });
</script>

<svelte:window onkeydown={handleKey} onpointerup={() => connected && allowSound()} />

<main class="mx-auto flex h-dvh max-w-xl flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 landscape:max-lg:max-w-none">
    <h1 class="sr-only">記憶卡練習</h1>
    <div class="grid shrink-0 grid-cols-[2.75rem_1fr_2.75rem] items-center">
        <button type="button" class="-ml-2 grid size-11 place-items-center text-fg-2 hover:text-fg" aria-label="結束" title="結束" onclick={leave}>
            <X class="size-6" aria-hidden="true" />
        </button>
        <p class="text-center text-sm font-semibold tabular-nums text-fg-2">
            {#if round.length > 0}{Math.min(at + 1, round.length)} / {round.length}{/if}
        </p>
        <button
            type="button"
            class="ml-2 grid size-11 place-items-center {connected ? 'text-brand-text' : 'text-fg-2 hover:text-fg'}"
            aria-label="智能魔方"
            title="智能魔方"
            onclick={() => (connecting = true)}
        >
            {#if connected}
                <BluetoothConnected class="size-6" aria-hidden="true" />
            {:else}
                <Bluetooth class="size-6" aria-hidden="true" />
            {/if}
        </button>
    </div>

    {#if card}
        <div class="flex min-h-0 flex-1 flex-col gap-4 py-2 landscape:max-lg:flex-row">
            <div class="relative flex min-h-0 flex-[3] items-center justify-center [&>svg:first-child]:h-full [&>svg:first-child]:max-h-80 [&>svg:first-child]:w-full [&>svg:first-child]:max-w-80">
                <CaseDiagram setup={card.line.setup} stage={card.stage} arrow={open ? card.arrow : undefined} size={320} />
                {#if right}
                    <span class="absolute grid size-20 place-items-center rounded-full bg-fg text-white shadow-float animate-in fade-in-0 zoom-in-75 duration-150 motion-reduce:animate-none">
                        <DrawnTick size={40} stroke={3} />
                    </span>
                {/if}
            </div>

            {#key at}
                <button
                    type="button"
                    class="relative flex min-h-36 flex-[2] flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border border-divider px-4"
                    aria-label={open ? undefined : "看答案"}
                    aria-expanded={open}
                    onclick={() => (open = !open)}
                >
                    {#if open}
                        <span class="text-sm font-semibold text-brand-text">{card.ref.name}</span>
                        <span class="text-balance text-center text-2xl leading-10"><AlgText alg={card.line.alg} /></span>
                    {/if}
                    <FrostedGlass {open} />
                </button>
            {/key}
        </div>
        <p class="sr-only" role="status">{right ? "對了" : ""}</p>

        <div class="flex shrink-0 items-center justify-between pt-2">
            <button type="button" class="icon-button" aria-disabled={at === 0} aria-label="上一題" title="上一題" onclick={() => show(at - 1)}>
                <ChevronLeft class="size-6" aria-hidden="true" />
            </button>
            {#if connected}
                <button type="button" class="icon-button" aria-label="這題重來" title="這題重來" onclick={() => attempt?.restart()}>
                    <RotateCcw class="size-5" aria-hidden="true" />
                </button>
            {/if}
            <button type="button" class="icon-button-brand" aria-label="下一題" title="下一題" onclick={() => show(at + 1)}>
                <ChevronRight class="size-6" aria-hidden="true" />
            </button>
        </div>
    {:else if over}
        <div class="flex flex-1 flex-col items-center justify-center gap-3">
            <button type="button" class="button-brand" onclick={start}>
                <RotateCcw class="size-4" aria-hidden="true" />
                再一輪
            </button>
            <button type="button" class="button-alt" onclick={leave}>結束</button>
        </div>
    {/if}
</main>

<Dialog.Root bind:open={connecting}>
    <Dialog.Content class="w-[calc(100vw-1rem)] max-w-md px-4 pb-5 pt-4 sm:px-6">
        <Dialog.Header class="text-left">
            <Dialog.Title class="text-xl font-semibold leading-8">智能魔方</Dialog.Title>
        </Dialog.Header>
        <CubeConnector />
    </Dialog.Content>
</Dialog.Root>
