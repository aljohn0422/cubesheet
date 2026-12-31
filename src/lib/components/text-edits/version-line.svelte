<script lang="ts">
    import { version } from "$app/environment";
    import { Pencil } from "lucide-svelte";
    import { textEdits } from "$lib/text-edits/store.svelte";

    let { onnavigate }: { onnavigate?: () => void } = $props();

    const TAPS = 7;
    const PAUSE_MS = 1500;

    let taps = 0;
    let lastTap = 0;

    const intoView = (node: HTMLElement) => node.scrollIntoView({ block: "center" });

    function tapped() {
        const now = Date.now();
        taps = now - lastTap < PAUSE_MS ? taps + 1 : 1;
        lastTap = now;
        if (taps >= TAPS) textEdits.unlocked = true;
    }

    function start() {
        textEdits.turn(true);
        onnavigate?.();
    }
</script>

<div class="border-t border-divider pt-1.5 text-fg-2">
    <button type="button" class="flex min-h-11 w-full cursor-text select-none items-center text-left text-xs tabular-nums" onclick={tapped}>
        版本 {version}
    </button>
    {#if textEdits.unlocked && !textEdits.on}
        <button type="button" use:intoView class="button-alt mt-1 w-full bg-white" onclick={start}>
            <Pencil class="size-4" aria-hidden="true" />
            修改網頁文字
        </button>
    {/if}
</div>
