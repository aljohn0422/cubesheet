<script lang="ts" module>
    import type { CaseLine } from "$lib/case-presentation";
    import type { CardRef } from "$lib/cards/deck";

    export interface OpenCase {
        title: string;
        line: CaseLine;
        card?: CardRef;
    }
</script>

<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { stageStickers } from "$lib/case-presentation";
    import AddCard from "$lib/components/cards/add-card.svelte";
    import type { Stage } from "$lib/data/types";
    import CaseDialogBody from "./case-dialog-body.svelte";

    let { stage }: { stage?: Stage } = $props();

    let shown = $state.raw<OpenCase>();
    let open = $state(false);

    export function show(next: OpenCase) {
        shown = next;
        open = true;
    }
</script>

{#if shown}
    {@const { title, line, card } = shown}
    <Dialog.Root bind:open>
        <Dialog.Content class="w-[calc(100vw-1rem)] max-w-md gap-2 px-4 pb-3 pt-4 sm:px-6 sm:pb-4">
            <Dialog.Header class="text-left {card ? 'pr-36' : 'pr-24'}">
                <Dialog.Title class="text-xl font-semibold leading-8 tracking-[-0.01em] text-fg">{title}</Dialog.Title>
            </Dialog.Header>
            {#if card}
                <AddCard {card} class="absolute right-[6.25rem] top-3" />
            {/if}
            <CaseDialogBody {line} stickers={stageStickers(stage)} />
        </Dialog.Content>
    </Dialog.Root>
{/if}
