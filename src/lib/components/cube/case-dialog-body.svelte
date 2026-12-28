<script lang="ts">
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

{#if practising}
    {#await import("$lib/components/smart-cube/alg-practice.svelte")}
        <div class="h-[224px]" aria-hidden="true"></div>
    {:then { default: AlgPractice }}
        <AlgPractice {alg} onback={() => (practising = false)} />
    {:catch}
        {@render failed()}
    {/await}
{:else}
    {#await loadPlayer()}
        <div class="h-[224px]" aria-hidden="true"></div>
    {:then { default: PlayerCard }}
        <PlayerCard
            {alg}
            {puzzle}
            mask={player.mask}
            setup={player.setup}
            anchor={player.anchor}
            onpractise={puzzle === "3x3x3" ? () => (practising = true) : undefined}
        />
    {:catch}
        {@render failed()}
    {/await}
{/if}
