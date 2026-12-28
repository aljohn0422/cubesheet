<script lang="ts">
    import type { Solve } from "$lib/timer/schema";
    import type { TimerStore } from "$lib/timer/store.svelte";

    let { store, solve, ondelete }: { store: TimerStore | undefined; solve: Solve; ondelete: (id: string) => void } = $props();
</script>

<button type="button" class="text-button" class:on={solve.penalty === "+2"} aria-pressed={solve.penalty === "+2"} aria-keyshortcuts="2" title="快捷鍵 2" onclick={() => store?.togglePenalty(solve.id, "+2")}>+2</button>
<button type="button" class="text-button" class:on={solve.penalty === "DNF"} aria-pressed={solve.penalty === "DNF"} aria-keyshortcuts="D" title="快捷鍵 D" onclick={() => store?.togglePenalty(solve.id, "DNF")}>DNF</button>
<button
    type="button"
    class="tool-button"
    class:on={solve.favorite}
    aria-pressed={solve.favorite}
    aria-label={solve.favorite ? "取消最愛" : "加入最愛"}
    onclick={() => store?.toggleFavorite(solve.id)}
>
    <svg width="20" height="20" viewBox="0 0 24 24" fill={solve.favorite ? "currentColor" : "none"} stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"
        ><path d="M12 3.6l2.55 5.2 5.75.85-4.15 4.05.98 5.7L12 16.7l-5.13 2.7.98-5.7L3.7 9.65l5.75-.85z" /></svg
    >
</button>
<button type="button" class="tool-button" aria-label="刪除這次成績" aria-keyshortcuts="Delete Backspace" title="快捷鍵 Delete" onclick={() => ondelete(solve.id)}>
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
        ><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg
    >
</button>
