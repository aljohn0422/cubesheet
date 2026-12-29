<script lang="ts">
    import { X } from "lucide-svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import { findCards } from "$lib/cards/catalog";
    import { cardKey, type CardRef } from "$lib/cards/deck";

    let { refs, onremove }: { refs: CardRef[]; onremove: (ref: CardRef) => void } = $props();
</script>

<ul class="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
    {#each findCards(refs) as card (cardKey(card.ref))}
        <li class="relative flex flex-col items-center gap-1 rounded-xl border border-divider px-1 pb-1.5 pt-3">
            <CaseDiagram setup={card.line.setup} stage={card.stage} arrow={card.arrow} size={56} />
            <span class="whitespace-nowrap text-sm font-semibold leading-6 text-brand-text">{card.ref.name}</span>
            <button
                type="button"
                class="group absolute right-0 top-0 grid size-11 place-items-start justify-items-end p-1"
                aria-label="移除 {card.ref.name}"
                title="移除"
                onclick={() => onremove(card.ref)}
            >
                <span class="grid size-6 place-items-center rounded-full bg-white text-fg-2 transition-colors group-hover:bg-mute group-hover:text-fg">
                    <X class="size-4" aria-hidden="true" />
                </span>
            </button>
        </li>
    {/each}
</ul>
