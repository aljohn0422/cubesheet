<script lang="ts">
    import { Check, ChevronDown } from "lucide-svelte";
    import { MAX_NAME_LENGTH, type EventId } from "$lib/timer/schema";
    import type { TimerStore } from "$lib/timer/store.svelte";

    let {
        store,
        open = $bindable(false),
        onswitch,
    }: { store: TimerStore | undefined; open?: boolean; onswitch?: () => void } = $props();

    const EVENT_LABEL: Record<EventId, string> = { "333": "3×3" };

    let menuMode = $state<"list" | "new" | "rename">("list");
    let draft = $state("");
    let menuBox = $state<HTMLElement>();

    function openMenu() {
        menuMode = "list";
        open = !open;
    }

    let menuButton = $state<HTMLButtonElement>();

    function closeMenu(refocus = false) {
        open = false;
        menuMode = "list";
        if (refocus) menuButton?.focus();
    }

    function leaveMenu(e: FocusEvent) {
        const next = e.relatedTarget as Node | null;
        if (open && next && !menuBox?.contains(next)) closeMenu();
    }

    function startDraft(mode: "new" | "rename") {
        menuMode = mode;
        draft = mode === "rename" ? (store?.current?.name ?? "") : "";
    }

    function submitDraft(e: SubmitEvent) {
        e.preventDefault();
        if (!store || !draft.trim()) return;
        if (menuMode === "new") store.createSession(draft);
        else if (store.current) store.renameSession(store.current.id, draft);
        onswitch?.();
        closeMenu();
    }

    function pickSession(id: string) {
        store?.selectSession(id);
        onswitch?.();
        closeMenu();
    }

    function deleteSession() {
        const current = store?.current;
        if (!store || !current) return;
        const count = store.currentSolves.length;
        if (!confirm(`刪除「${current.name}」和裡面的 ${count} 次成績？`)) return;
        store.deleteSession(current.id);
        onswitch?.();
        closeMenu();
    }

    function focusOnMount(node: HTMLInputElement) {
        node.focus();
        node.select();
    }

    function onkeydown(e: KeyboardEvent) {
        if (!open || e.key !== "Escape") return;
        if (menuMode !== "list") menuMode = "list";
        else closeMenu(true);
    }

    function onpointerdown(e: PointerEvent) {
        if (open && menuBox && !menuBox.contains(e.target as Node)) closeMenu();
    }
</script>

<svelte:window {onkeydown} {onpointerdown} />

<div class="session" bind:this={menuBox} onfocusout={leaveMenu}>
    <button
        type="button"
        class="session-button"
        bind:this={menuButton}
        aria-expanded={open}
        aria-controls="session-menu"
        onclick={openMenu}
        disabled={!store}
    >
        <span class="muted">{EVENT_LABEL[store?.current?.event ?? "333"]}</span>
        <span class="session-name">{store?.current?.name ?? ""}</span>
        <span class="muted"><ChevronDown class="size-4" aria-hidden="true" /></span>
    </button>

    {#if open && store}
        <div id="session-menu" class="menu">
            {#if menuMode === "list"}
                <ul>
                    {#each store.liveSessions as s (s.id)}
                        <li>
                            <button type="button" class="menu-item" aria-current={s.id === store.current?.id} onclick={() => pickSession(s.id)}>
                                <span class="truncate">{s.name}</span>
                                {#if s.id === store.current?.id}<Check class="size-4" aria-hidden="true" />{/if}
                            </button>
                        </li>
                    {/each}
                </ul>
                <div class="menu-actions">
                    <button type="button" class="menu-item" onclick={() => startDraft("new")}>新增</button>
                    <button type="button" class="menu-item" onclick={() => startDraft("rename")}>重新命名</button>
                    <button type="button" class="menu-item danger" onclick={deleteSession}>刪除</button>
                </div>
            {:else}
                <form class="menu-form" onsubmit={submitDraft}>
                    <label class="sr-only" for="session-draft">{menuMode === "new" ? "新 session 名稱" : "session 名稱"}</label>
                    <input id="session-draft" bind:value={draft} maxlength={MAX_NAME_LENGTH} autocomplete="off" use:focusOnMount />
                    <div class="menu-form-actions">
                        <button type="button" class="text-button" onclick={() => (menuMode = "list")}>取消</button>
                        <button type="submit" class="text-button strong" disabled={!draft.trim()}>{menuMode === "new" ? "新增" : "儲存"}</button>
                    </div>
                </form>
            {/if}
        </div>
    {/if}
</div>

<style>
    .session {
        position: relative;
        min-width: 0;
        margin-left: -8px;
    }

    .session-button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 44px;
        max-width: 100%;
        padding: 0 8px;
        border-radius: 8px;
        font: 500 15px/1 var(--ui);
    }

    .session-name {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .menu {
        pointer-events: auto;
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        z-index: 10;
        width: min(280px, calc(100vw - 40px));
        padding: 6px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--panel);
        box-shadow: 0 12px 32px var(--shadow);
        font-size: 15px;
    }

    .menu ul {
        max-height: 50dvh;
        overflow-y: auto;
    }

    .menu-item {
        display: flex;
        width: 100%;
        min-height: 44px;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 0 10px;
        border-radius: 8px;
        text-align: left;
    }

    .menu-item:focus-visible {
        outline-offset: -2px;
    }

    .menu-item:hover {
        background: var(--hover);
    }

    .menu-item[aria-current="true"] {
        font-weight: 600;
    }

    .menu-item.danger {
        color: var(--danger);
    }

    .menu-actions {
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1px solid var(--line);
        display: grid;
        grid-template-columns: repeat(3, 1fr);
    }

    .menu-actions .menu-item {
        justify-content: center;
        color: var(--muted);
    }

    .menu-actions .menu-item.danger {
        color: var(--danger);
    }

    .menu-form {
        display: grid;
        gap: 6px;
        padding: 4px;
    }

    .menu-form input {
        user-select: text;
        -webkit-user-select: text;
        -webkit-touch-callout: default;
        min-height: 44px;
        padding: 0 12px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--bg);
        color: var(--ink);
        font: inherit;
    }

    .menu-form-actions {
        display: flex;
        justify-content: flex-end;
    }
</style>
