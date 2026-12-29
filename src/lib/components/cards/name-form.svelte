<script lang="ts">
    import { untrack } from "svelte";
    import { MAX_DECK_NAME } from "$lib/cards/deck";
    import { focusAndSelect } from "$lib/focus";

    let { value = "", onsave, oncancel }: { value?: string; onsave: (name: string) => void; oncancel: () => void } = $props();

    let draft = $state(untrack(() => value));

    function submit(event: SubmitEvent) {
        event.preventDefault();
        if (draft.trim()) onsave(draft.trim());
    }
</script>

<form class="flex flex-wrap gap-2" onsubmit={submit}>
    <input
        class="min-h-11 min-w-0 flex-1 basis-48 rounded-lg border border-line px-3"
        aria-label="題組名稱"
        placeholder="題組名稱"
        required
        maxlength={MAX_DECK_NAME}
        bind:value={draft}
        use:focusAndSelect
        onkeydown={(event) => event.key === "Escape" && oncancel()}
    />
    <button type="submit" class="button-brand">儲存</button>
    <button type="button" class="button-alt" onclick={oncancel}>取消</button>
</form>
