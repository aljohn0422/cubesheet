<script lang="ts">
    import { flushSync } from "svelte";
    import { Parentheses, Trash2 } from "lucide-svelte";
    import { withBrackets, type TextEdit } from "$lib/text-edits/edits";
    import { textEdits } from "$lib/text-edits/store.svelte";

    let dialog: HTMLDialogElement;
    let edit = $state.raw<TextEdit>();
    let text = $state("");
    let field = $state<HTMLTextAreaElement>();

    export function show(next: TextEdit) {
        flushSync(() => {
            edit = next;
            text = next.revised;
        });
        dialog.showModal();
        field?.focus();
    }

    function save(revised: string) {
        if (edit) textEdits.keep({ ...edit, revised });
        dialog.close();
    }

    function bracket() {
        if (!field || !edit) return;
        const next = withBrackets(text, field.selectionStart, field.selectionEnd, edit.formula);
        flushSync(() => (text = next.text));
        field.focus();
        field.setSelectionRange(next.caret, next.caret);
    }

    function keyed(event: KeyboardEvent) {
        if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        save(text);
    }

    $effect(() => {
        const at = field;
        at?.addEventListener("keydown", keyed);
        return () => at?.removeEventListener("keydown", keyed);
    });
</script>

<dialog
    bind:this={dialog}
    aria-labelledby="text-edit-title"
    class="pointer-events-auto mx-auto mb-auto mt-2 max-h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-lg overflow-y-auto rounded-xl bg-white p-4 text-fg shadow-float backdrop:bg-black/50 sm:mt-[12dvh] sm:p-6"
>
    {#if edit}
        <h2 id="text-edit-title" class="text-xl font-semibold leading-8 tracking-[-0.01em]">修改文字</h2>
        <p class="text-sm text-fg-2">{edit.place}</p>
        <p class="mt-3 max-h-[20dvh] overflow-y-auto rounded-lg bg-soft px-3 py-2 text-sm {edit.formula ? 'alg-text' : ''}">{edit.original}</p>
        <label class="mt-4 block text-sm font-semibold" for="text-edit-field">改成</label>
        <textarea
            id="text-edit-field"
            bind:this={field}
            bind:value={text}
            rows="3"
            autocapitalize="off"
            autocomplete="off"
            spellcheck="false"
            enterkeyhint="done"
            class="mt-1 block max-h-[32dvh] min-h-20 w-full resize-none rounded-lg border border-divider bg-soft px-3 py-2 text-base leading-7 [field-sizing:content] focus:border-brand-text focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand {edit.formula ? 'alg-text' : ''}"
        ></textarea>
        <div class="mt-3 flex gap-2">
            <button type="button" class="button-alt px-4" onclick={bracket}>
                <Parentheses class="size-4" aria-hidden="true" />
                加括號
            </button>
            <button type="button" class="button-alt px-4" onclick={() => save("")}>
                <Trash2 class="size-4" aria-hidden="true" />
                整段刪除
            </button>
        </div>
        <div class="mt-4 flex justify-end gap-2 border-t border-divider pt-4">
            <button type="button" class="button-alt" onclick={() => dialog.close()}>取消</button>
            <button type="button" class="button-brand" onclick={() => save(text)}>加入清單</button>
        </div>
    {/if}
</dialog>
