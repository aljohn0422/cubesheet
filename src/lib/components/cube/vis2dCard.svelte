<script lang="ts" module>
    let playerModule: Promise<typeof import("./playerCard.svelte")> | undefined;
    const loadPlayer = () =>
        (playerModule ??= import("./playerCard.svelte").catch((error) => {
            playerModule = undefined;
            throw error;
        }));

    let prefetchScheduled = false;
    function schedulePrefetch() {
        if (prefetchScheduled) return;
        prefetchScheduled = true;
        if ("requestIdleCallback" in window) requestIdleCallback(loadPlayer);
        else setTimeout(loadPlayer, 2000);
    }
</script>

<script lang="ts">
    import { onMount, type ComponentProps } from "svelte";
    import { Alg } from "cubing/alg";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import CubeImage from "./cubeImage.svelte";
    import { PLAYER_MASKS } from "./presets";

    type ImageProps = Omit<ComponentProps<typeof CubeImage>, "alg" | "stage" | "size" | "pzl">;

    let {
        alg,
        name,
        algDisplay,
        alternatives = [],
        stage,
        puzzle = "3x3x3",
        rows = 1,
        setup,
        ...image
    }: {
        alg: string;
        name: string;
        algDisplay?: string;
        alternatives?: string[];
        stage?: string;
        puzzle?: string;
        rows?: number;
        setup?: string;
    } & ImageProps = $props();

    function stripGrouping(alg: string) {
        return alg.replace(/[()]/g, "").replace(/\s+/g, " ").trim();
    }

    function countMoves(alg: string) {
        return stripGrouping(alg)
            .split(" ")
            .filter((move) => move && !/^[xyz]/.test(move)).length;
    }

    function toChunks(alg: string) {
        return alg.match(/\([^)]*\)|\S+/g) ?? [];
    }

    const displayAlg = $derived(algDisplay ?? alg);
    const playerMask = $derived(stage && puzzle === "3x3x3" ? PLAYER_MASKS[stage] : undefined);
    const cubeSize = $derived(parseInt(puzzle) || 3);
    const imageAlg = $derived(setup ? new Alg(setup).invert().toString() : stripGrouping(alg));
    const playerSetup = $derived(setup ? `x2 ${setup}` : undefined);

    onMount(schedulePrefetch);
</script>

{#snippet algText(text: string, size = "text-alg")}
    {@const chunks = toChunks(text)}
    <span class="font-mono font-semibold text-fg {size}"
        >{#each chunks as chunk, i}<span class="inline-block max-w-full">{chunk}</span
            >{i < chunks.length - 1 ? " " : ""}{/each}</span
    >
{/snippet}

{#snippet playerDialog(title: string, playAlg: string)}
    <Dialog.Content class="w-[calc(100vw-1.5rem)] max-w-sm gap-3 px-5 pb-5 pt-4">
        <Dialog.Header class="border-b border-divider pb-3 pr-12 text-left">
            <Dialog.Title class="text-xl font-semibold leading-8 tracking-[-0.01em] text-fg">{title}</Dialog.Title>
        </Dialog.Header>
        {#await loadPlayer()}
            <div class="h-[224px]" aria-hidden="true"></div>
        {:then { default: PlayerCard }}
            <PlayerCard
                alg={playAlg}
                {puzzle}
                mask={playerMask}
                setup={playerSetup}
                anchor={setup ? "start" : "end"}
            />
        {:catch}
            <p class="py-10 text-center text-sm text-fg-2">
                3D 動畫載入失敗。<button type="button" class="doc-link" onclick={() => location.reload()}>重新整理頁面</button>
            </p>
        {/await}
    </Dialog.Content>
{/snippet}

<div
    class={rows > 1 ? "grid" : "flex flex-col"}
    style={rows > 1 ? `grid-row: span ${rows}; grid-template-rows: subgrid;` : undefined}
>
    <Dialog.Root>
        <Dialog.Trigger
            onpointerdown={loadPlayer}
            class="flex w-full flex-1 items-start gap-4 p-4 text-left transition-colors hover:bg-soft active:bg-mute"
        >
            <CubeImage alg={imageAlg} {stage} pzl={cubeSize} size={88} {...image} />
            <div class="min-w-0 flex-1">
                <p class="text-sm font-semibold text-fg">{name}</p>
                <p class="mt-1 text-balance">{@render algText(displayAlg)}</p>
                <p class="mt-1.5 text-xs tabular-nums text-fg-2">{countMoves(displayAlg)} 步</p>
            </div>
        </Dialog.Trigger>
        {@render playerDialog(name, displayAlg)}
    </Dialog.Root>

    {#each alternatives as alternative}
        <Dialog.Root>
            <Dialog.Trigger
                class="flex min-h-11 w-full items-baseline gap-3 border-t border-divider px-4 py-2.5 text-left transition-colors hover:bg-soft active:bg-mute"
            >
                <span class="shrink-0 text-xs text-fg-2">或</span>
                <span class="min-w-0 flex-1 text-balance">{@render algText(alternative, "text-sm")}</span>
                <span class="shrink-0 text-xs tabular-nums text-fg-2">{countMoves(alternative)} 步</span>
            </Dialog.Trigger>
            {@render playerDialog(`${name}（替代公式）`, alternative)}
        </Dialog.Root>
    {/each}
</div>
