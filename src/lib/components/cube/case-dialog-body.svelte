<script lang="ts">
    import { Bluetooth, SquarePlay } from "lucide-svelte";
    import LoadFailed from "$lib/components/load-failed.svelte";
    import PlayerCard from "./player-card.svelte";
    import type { CaseLine } from "$lib/case-presentation";

    let {
        line,
        stickers,
    }: {
        line: CaseLine;
        stickers: string;
    } = $props();

    let practising = $state(false);
    const Icon = $derived(practising ? SquarePlay : Bluetooth);
</script>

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

{#if practising}
    {#await import("$lib/components/smart-cube/alg-practice.svelte")}
        <div class="dialog-cube" aria-hidden="true"></div>
    {:then { default: AlgPractice }}
        <AlgPractice alg={line.alg} />
    {:catch}
        <p class="py-10 text-center text-sm text-fg-2">
            <LoadFailed />
        </p>
    {/await}
{:else}
    <PlayerCard alg={line.alg} setup={line.setup} {stickers} />
{/if}
