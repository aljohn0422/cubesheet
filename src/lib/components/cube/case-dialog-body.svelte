<script lang="ts">
    import { Bluetooth, SquarePlay } from "lucide-svelte";
    import type { CasePresentation } from "$lib/case-presentation";

    let {
        loadPlayer,
        alg,
        puzzle,
        player,
    }: {
        loadPlayer: () => Promise<typeof import("./playerCard.svelte")>;
        alg: string;
        puzzle: string;
        player: CasePresentation["player"];
    } = $props();

    let practising = $state(false);
</script>

{#snippet failed()}
    <p class="py-10 text-center text-sm text-fg-2">
        3D 動畫載入失敗。<button type="button" class="doc-link" onclick={() => location.reload()}>重新整理頁面</button>
    </p>
{/snippet}

{#if puzzle === "3x3x3"}
    {@const Icon = practising ? SquarePlay : Bluetooth}
    <button
        type="button"
        class="absolute right-14 top-3 inline-flex size-11 items-center justify-center rounded-lg text-fg-2 transition-colors hover:bg-mute hover:text-fg"
        aria-label={practising ? "回到動畫" : "用智能方塊練習"}
        title={practising ? "回到動畫" : "用智能方塊練習"}
        onclick={() => (practising = !practising)}
    >
        <span class="grid size-8 place-items-center rounded-lg border border-line">
            <Icon class="size-5" aria-hidden="true" />
        </span>
    </button>
{/if}

{#if practising}
    {#await import("$lib/components/smart-cube/alg-practice.svelte")}
        <div class="dialog-cube" aria-hidden="true"></div>
    {:then { default: AlgPractice }}
        <AlgPractice {alg} />
    {:catch}
        {@render failed()}
    {/await}
{:else}
    {#await loadPlayer()}
        <div class="dialog-cube" aria-hidden="true"></div>
    {:then { default: PlayerCard }}
        <PlayerCard {alg} {puzzle} mask={player.mask} setup={player.setup} anchor={player.anchor} />
    {:catch}
        {@render failed()}
    {/await}
{/if}
