<script lang="ts">
    import { tick } from "svelte";
    import { ArrowLeft, Bluetooth } from "lucide-svelte";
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
    let back = $state<HTMLButtonElement>();

    async function practise() {
        practising = true;
        await tick();
        back?.focus();
    }
</script>

{#snippet failed()}
    <p class="py-10 text-center text-sm text-fg-2">
        3D 動畫載入失敗。<button type="button" class="doc-link" onclick={() => location.reload()}>重新整理頁面</button>
    </p>
{/snippet}

{#if practising}
    <button type="button" class="button-outline justify-self-start" bind:this={back} onclick={() => (practising = false)}>
        <ArrowLeft class="size-4" aria-hidden="true" />
        回到動畫
    </button>
    {#await import("$lib/components/smart-cube/alg-practice.svelte")}
        <div class="h-[224px]" aria-hidden="true"></div>
    {:then { default: AlgPractice }}
        <AlgPractice {alg} />
    {:catch}
        {@render failed()}
    {/await}
{:else}
    {#await loadPlayer()}
        <div class="h-[224px]" aria-hidden="true"></div>
    {:then { default: PlayerCard }}
        <PlayerCard {alg} {puzzle} mask={player.mask} setup={player.setup} anchor={player.anchor} />
    {:catch}
        {@render failed()}
    {/await}
    {#if puzzle === "3x3x3"}
        <button type="button" class="button-alt w-full" onclick={practise}>
            <Bluetooth class="size-4" aria-hidden="true" />
            用智能方塊練習
        </button>
    {/if}
{/if}
