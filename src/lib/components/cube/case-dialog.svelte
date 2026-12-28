<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { stageStickers, type CaseLine } from "$lib/case-presentation";
    import type { Stage } from "$lib/data/types";
    import CaseDialogBody from "./case-dialog-body.svelte";

    let { title, line, stage }: { title: string; line: CaseLine; stage?: Stage } = $props();
</script>

<Dialog.Content class="w-[calc(100vw-1rem)] max-w-md gap-2 px-4 pb-3 pt-4 sm:px-6 sm:pb-4">
    <Dialog.Header class="pr-24 text-left">
        <Dialog.Title class="text-xl font-semibold leading-8 tracking-[-0.01em] text-fg">{title}</Dialog.Title>
    </Dialog.Header>
    <CaseDialogBody {line} stickers={stageStickers(stage)} />
</Dialog.Content>
