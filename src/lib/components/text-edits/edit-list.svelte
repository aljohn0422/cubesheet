<script lang="ts">
    import { version } from "$app/environment";
    import { Check, Copy, Undo2, X } from "lucide-svelte";
    import { editsAsText, EVERY_PAGE, type TextEdit } from "$lib/text-edits/edits";
    import { textEdits } from "$lib/text-edits/store.svelte";

    let { onedit }: { onedit: (edit: TextEdit) => void } = $props();

    let dialog: HTMLDialogElement;

    export const show = () => dialog.showModal();

    let copied = $state(false);
    let refused = $state(false);
    let cleared = $state.raw<TextEdit[]>([]);

    const text = $derived(editsAsText(textEdits.edits, version));
    const pageOf = (edit: TextEdit) => (edit.path === EVERY_PAGE ? "每一頁" : edit.page);

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            copied = true;
        } catch {
            refused = true;
        }
    }

    function clear() {
        cleared = textEdits.edits;
        textEdits.replaceAll([]);
    }

    function restore() {
        textEdits.replaceAll(cleared);
        cleared = [];
    }

    function closed() {
        copied = false;
        refused = false;
        cleared = [];
    }

    $effect(() => {
        const beside = (event: MouseEvent) => event.target === dialog && dialog.close();
        dialog.addEventListener("click", beside);
        return () => dialog.removeEventListener("click", beside);
    });

    $effect(() => {
        void text;
        copied = false;
    });
</script>

<dialog
    bind:this={dialog}
    aria-labelledby="text-list-title"
    onclose={closed}
    class="pointer-events-auto m-auto w-[calc(100vw-1rem)] max-w-lg rounded-xl bg-white p-0 text-fg shadow-float backdrop:bg-black/50"
>
    <div class="flex max-h-[calc(100dvh-2rem)] flex-col">
        <div class="flex items-center justify-between py-3 pl-4 pr-3 sm:pl-6">
            <h2 id="text-list-title" class="text-xl font-semibold leading-8 tracking-[-0.01em]">修正清單</h2>
            <button
                type="button"
                class="grid size-11 place-items-center rounded-full text-fg-2 transition-colors hover:bg-mute hover:text-fg"
                aria-label="關閉"
                onclick={() => dialog.close()}
            >
                <X class="size-5" aria-hidden="true" />
            </button>
        </div>

        {#if textEdits.edits.length > 0}
            <ul class="min-h-0 overflow-y-auto border-y border-divider">
                {#each textEdits.edits as edit (`${edit.path}\n${edit.place}\n${edit.original}`)}
                    <li class="flex items-start border-divider pr-3 [&+&]:border-t">
                        <button type="button" class="min-w-0 flex-1 py-3 pl-4 pr-2 text-left text-sm transition-colors hover:bg-soft sm:pl-6" onclick={() => onedit(edit)}>
                            <span class="block text-xs leading-5 text-fg-2">{pageOf(edit)} › {edit.place}</span>
                            <span class="mt-1 line-clamp-3 break-words text-fg-2 line-through {edit.formula ? 'alg-text' : ''}">{edit.original}</span>
                            {#if edit.revised}
                                <span class="mt-1 line-clamp-6 break-words font-medium {edit.formula ? 'alg-text' : ''}">{edit.revised}</span>
                            {:else}
                                <span class="mt-1 block font-medium">整段刪除</span>
                            {/if}
                        </button>
                        <button
                            type="button"
                            class="mt-2 grid size-11 shrink-0 place-items-center rounded-full text-fg-2 transition-colors hover:bg-mute hover:text-fg"
                            aria-label="恢復原文：{edit.original}"
                            title="恢復原文"
                            onclick={() => textEdits.drop(edit)}
                        >
                            <Undo2 class="size-5" aria-hidden="true" />
                        </button>
                    </li>
                {/each}
            </ul>
            {#if refused}
                <div class="px-4 pt-4 sm:px-6">
                    <label class="text-sm" for="text-list-copy">瀏覽器不讓網頁複製，請長按下面的文字全選再複製。</label>
                    <textarea id="text-list-copy" readonly rows="5" class="mt-2 w-full rounded-lg border border-divider bg-soft p-3 text-base" onfocus={(event) => event.currentTarget.select()}
                        >{text}</textarea
                    >
                </div>
            {/if}
            <div class="flex justify-between gap-2 p-4 sm:px-6">
                <button type="button" class="button-alt" onclick={clear}>全部清除</button>
                <button type="button" class="button-brand" onclick={copy}>
                    {#if copied}
                        <Check class="size-4" aria-hidden="true" />
                    {:else}
                        <Copy class="size-4" aria-hidden="true" />
                    {/if}
                    <span aria-live="polite">{copied ? "已複製" : "複製全部"}</span>
                </button>
            </div>
        {:else}
            <div class="flex min-h-24 items-center justify-between gap-4 px-4 pb-4 sm:px-6">
                <p class="text-sm text-fg-2">{cleared.length > 0 ? `已清除 ${cleared.length} 處` : "還沒有修正。選「修改」，再點網頁上的文字。"}</p>
                {#if cleared.length > 0}
                    <button type="button" class="button-alt" onclick={restore}>復原</button>
                {/if}
            </div>
        {/if}
        {#if textEdits.failed}
            <p class="px-4 pb-4 text-sm text-errata sm:px-6">這個瀏覽器存不下清單，離開前請先複製。</p>
        {/if}
    </div>
</dialog>
