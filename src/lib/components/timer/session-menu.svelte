<script lang="ts">
    import { ChevronDown, ClipboardPaste, Download, FolderOpen, Pencil, Plus, Trash2, Upload } from "lucide-svelte";
    import EventIcon from "$lib/components/timer/event-icon.svelte";
    import { placeShared, readShared, type SharedTimes } from "$lib/timer/cubetime";
    import { alikeEvents } from "$lib/timer/scramble-event";
    import { backupName, backupText, readTransfer, rehouse, TransferError, type Incoming, type TransferProblem } from "$lib/timer/transfer";
    import { EVENT_NAME } from "$lib/timer/events";
    import { EVENTS, MAX_NAME_LENGTH, sameName, type EventId, type Session } from "$lib/timer/schema";
    import type { TimerStore } from "$lib/timer/store.svelte";

    let {
        store,
        open = $bindable(false),
        counted = false,
        onchange,
    }: {
        store: TimerStore | undefined;
        open?: boolean;
        counted?: boolean;
        onchange: () => void;
    } = $props();


    let mode = $state<"list" | "new" | "edit" | "paste" | "choose" | "report">("list");
    let draft = $state("");
    let draftEvent = $state<EventId>("333");
    const taken = $derived(store?.nameTaken(draft, mode === "edit" ? store.current?.id : undefined) ?? false);
    const usable = $derived(draft.trim() !== "" && !taken);
    let box = $state<HTMLElement>();
    let button = $state<HTMLButtonElement>();

    function toggle() {
        showList();
        open = !open;
    }

    function showList() {
        mode = "list";
        shared = null;
        filed = null;
        pasted = "";
        pasteProblem = "";
        typing = false;
    }

    function close() {
        open = false;
        showList();
    }

    export function back() {
        if (mode !== "list" && mode !== "report") return stepBack();
        close();
        button?.focus();
    }

    function stepBack() {
        if (importing) return;
        if (mode === "new" && shared && homes.length) mode = "choose";
        else if (filed && filed.at > 0) filed = { ...filed, at: filed.at - 1 };
        else if (shared || filed) {
            shared = null;
            filed = null;
            mode = "paste";
        } else showList();
    }

    function closeOutside(e: PointerEvent) {
        if (open && !box?.contains(e.target as Node)) close();
    }

    function leaveMenu(e: FocusEvent) {
        const next = e.relatedTarget as Node | null;
        if (open && next && !box?.contains(next)) close();
    }

    function startDraft(next: "new" | "edit") {
        mode = next;
        draft = next === "edit" ? (store?.current?.name ?? "") : "";
        draftEvent = store?.current?.event ?? "333";
    }

    function startSharedSession() {
        if (!store || !shared) return;
        mode = "new";
        const name = shared.name ?? "CubeTime";
        draft = store.nameTaken(name) ? "" : name;
        draftEvent = shared.events.length < EVENTS.length ? shared.events[0] : (store.current?.event ?? "333");
    }

    function submitDraft(e: SubmitEvent) {
        e.preventDefault();
        if (!store || !usable) return;
        if (shared) {
            importShared({ name: draft, event: draftEvent });
            return;
        }
        if (mode === "new") {
            store.createSession(draft, draftEvent);
            onchange();
        } else if (store.current) store.editSession(store.current.id, { name: draft, event: draftEvent });
        close();
    }

    function focusChosen(node: HTMLElement, event: EventId) {
        if (event === draftEvent) node.focus();
    }

    function focusFirst(node: HTMLElement, first = true) {
        if (first) node.focus({ preventScroll: true });
    }

    function focusWithKeyboard(node: HTMLElement) {
        if (matchMedia("(hover: hover)").matches) node.focus();
    }

    function pickSession(id: string) {
        store?.selectSession(id);
        onchange();
        close();
    }

    const PROBLEM: Record<TransferProblem, string> = {
        unreadable: "匯入失敗，請確認資料來源。",
        newer: "這個備份檔是較新的版本，請重新整理頁面再試一次。",
        empty: "沒有可以匯入的成績。",
    };

    const NO_PENALTIES = "CSV 檔沒有標示 +2 和 DNF，全部會當成一般成績匯入。";

    let report = $state<{ title: string; notes: string[]; undoable?: boolean }>({ title: "", notes: [] });
    let fileInput = $state<HTMLInputElement>();
    let importing = $state(false);
    let pasted = $state("");
    let pasteProblem = $state("");
    let typing = $state(false);
    let shared = $state.raw<SharedTimes | null>(null);
    let filed = $state.raw<{ incoming: Incoming; asks: Session[]; at: number; homes: Map<string, Session> } | null>(null);
    const asked = $derived(filed?.asks[filed.at]);
    const homes = $derived(shared ? homesFor(shared.events, shared.name) : asked ? homesFor(alikeEvents(asked.event), asked.name, asked.id) : []);
    const source = $derived.by(() => {
        if (shared) return [shared.name, `${amount(shared.solves.length)} 次成績`].filter(Boolean).join(" · ");
        if (!filed || !asked) return "";
        const count = filed.incoming.solves.reduce((n, s) => n + (s.sessionId === asked.id ? 1 : 0), 0);
        return `${asked.name} · ${amount(count)} 次成績${filed.asks.length > 1 ? `（${filed.at + 1}/${filed.asks.length}）` : ""}`;
    });
    const view = $derived(importing ? "report" : mode);

    const amount = (n: number) => n.toLocaleString("en-US");

    function homesFor(events: readonly EventId[], name: string | null, id?: string): Session[] {
        const rank = (s: Session) => (s.id === id ? 0 : name !== null && sameName(s.name, name) ? 1 : 2 + events.indexOf(s.event));
        return (store?.liveSessions ?? []).filter((s) => s.id === id || events.includes(s.event)).toSorted((a, b) => rank(a) - rank(b));
    }

    function backUp() {
        if (!store) return;
        const url = URL.createObjectURL(new Blob([backupText(store.sessions, store.solves)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = backupName();
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        close();
    }

    async function importFile(e: Event & { currentTarget: HTMLInputElement }) {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = "";
        if (!file) return;
        open = true;
        try {
            await takeText(await file.text(), file.name);
        } catch {
            fail("無法讀取這個檔案，請再試一次。");
        }
    }

    function importPasted(e: SubmitEvent) {
        e.preventDefault();
        takeText(pasted);
    }

    async function importClipboard() {
        pasteProblem = "";
        let text: string;
        try {
            text = await navigator.clipboard.readText();
        } catch {
            typing = true;
            return;
        }
        if (mode !== "paste") return;
        if (text.trim() === "") fail("剪貼簿裡沒有文字。");
        else takeText(text);
    }

    function pasteAnywhere(e: ClipboardEvent) {
        if (!open || view !== "paste" || typing) return;
        const text = e.clipboardData?.getData("text/plain") ?? "";
        if (text.trim() === "") return;
        e.preventDefault();
        takeText(text);
    }

    function fail(problem: string) {
        mode = "paste";
        pasteProblem = problem;
    }

    async function takeText(text: string, fileName = "") {
        pasteProblem = "";
        const times = readShared(text, fileName);
        if (times?.solves.length) {
            shared = times;
            if (homes.length) mode = "choose";
            else startSharedSession();
            return;
        }
        if (times) return fail(times.untimed ? "這些成績都是 DNF，而且沒有時間，無法匯入。" : PROBLEM.empty);
        let incoming: Incoming;
        try {
            incoming = readTransfer(text);
        } catch (error) {
            return fail(PROBLEM[error instanceof TransferError ? error.problem : "unreadable"]);
        }
        const asks = incoming.fromBackup ? [] : incoming.sessions.filter((s) => homesFor(alikeEvents(s.event), s.name, s.id).length);
        if (!asks.length) {
            await importIncoming(incoming);
            return;
        }
        filed = { incoming, asks, at: 0, homes: new Map() };
        mode = "choose";
    }

    function chooseHome(home: Session) {
        if (shared) importShared(home);
        else settle(home);
    }

    function settle(home?: Session) {
        if (!filed || !asked) return;
        const next = { ...filed, at: filed.at + 1, homes: new Map(filed.homes) };
        if (home && home.id !== asked.id) next.homes.set(asked.id, home);
        else next.homes.delete(asked.id);
        if (next.at < next.asks.length) filed = next;
        else importFiled(next);
    }

    async function importFiled({ incoming, homes }: { incoming: Incoming; homes: Map<string, Session> }) {
        if (!store) return;
        await importIncoming(rehouse(incoming, homes, store.solves));
    }

    async function importShared(target: Session | { name: string; event: EventId }) {
        if (!store || !shared) return;
        const { untimed } = shared;
        await importIncoming(placeShared(shared, target, store.solves), untimed);
    }

    async function importIncoming(incoming: Incoming, untimed = 0) {
        if (!store) return;
        importing = true;
        open = true;
        report = { title: "正在匯入…", notes: [] };
        try {
            const before = store.current?.id;
            const { added, known, replaced, homes } = await store.importRecords(incoming, (saved, total) => {
                report = { title: `正在匯入 ${amount(saved)} / ${amount(total)}`, notes: ["匯入完成前，請不要離開這一頁。"] };
            });
            if (homes.length === 1) store.selectSession(homes[0].id);
            if (store.current?.id !== before) onchange();
            report = {
                title: added ? `已匯入 ${amount(added)} 次成績` : "沒有新的成績",
                undoable: added > 0,
                notes: [
                    homes.length === 1 ? `放進「${homes[0].name}」` : homes.length ? `放進 ${homes.length} 個 session` : "",
                    known ? `有 ${amount(known)} 次重複成績沒有匯入` : "",
                    incoming.elsewhere ? `其中 ${amount(incoming.elsewhere)} 次在其他 session，沒有移動` : "",
                    replaced ? `${amount(replaced)} 次原本沒有日期，已補上` : "",
                    untimed ? `有 ${amount(untimed)} 次沒有時間的 DNF 沒有匯入` : "",
                    incoming.otherEvents ? `有 ${amount(incoming.otherEvents)} 次不支援項目的成績沒有匯入` : "",
                    incoming.broken ? `有 ${amount(incoming.broken)} 次格式有誤的成績沒有匯入` : "",
                ].filter(Boolean),
            };
        } catch {
            report = { title: "匯入失敗", notes: ["成績沒有全部存好。請確認瀏覽器允許儲存資料，再匯入一次。"] };
        }
        importing = false;
        mode = "report";
        open = true;
    }

    function undoImport() {
        store?.undoImport();
        onchange();
        report = { title: "已復原", notes: ["剛才匯入的成績已經移除。"] };
    }

    function deleteSession() {
        const current = store?.current;
        if (!store || !current) return;
        const count = store.currentSolves.length;
        if (!confirm(`刪除「${current.name}」和裡面的 ${count} 次成績？`)) return;
        store.deleteSession(current.id);
        onchange();
        close();
    }
</script>

<svelte:window onpaste={pasteAnywhere} onpointerdown={closeOutside} onbeforeunload={(e) => importing && e.preventDefault()} />

<div class="session" bind:this={box} onfocusout={leaveMenu}>
    <button
        type="button"
        class="session-button"
        bind:this={button}
        aria-expanded={open}
        aria-controls="session-menu"
        onclick={toggle}
        disabled={!store}
    >
        {#if store?.current}
            <EventIcon event={store.current.event} />
            {#if store.current.name !== EVENT_NAME[store.current.event]}<span class="sr-only">{EVENT_NAME[store.current.event]}</span>{/if}
        {/if}
        <span class="session-name">{store?.current?.name ?? ""}</span>
        {#if counted && store}<span class="count">#{store.currentSolves.length}</span>{/if}
        <span class="muted"><ChevronDown class="size-4" aria-hidden="true" /></span>
    </button>

    <input type="file" class="hidden" accept=".json,.txt,.csv,application/json,text/plain,text/csv" aria-label="選擇要匯入的檔案" bind:this={fileInput} onchange={importFile} />

    {#if open && store}
        <div id="session-menu" class="menu">
            {#if view === "list"}
                <ul>
                    {#each store.liveSessions as s (s.id)}
                        {@const current = s.id === store.current?.id}
                        <li class="row" class:current>
                            <button type="button" class="menu-item" aria-current={current} onclick={() => pickSession(s.id)}>
                                <EventIcon event={s.event} />
                                {#if s.name !== EVENT_NAME[s.event]}<span class="sr-only">{EVENT_NAME[s.event]}</span>{/if}
                                <span class="truncate">{s.name}</span>
                            </button>
                            {#if current}
                                <button type="button" class="row-button" aria-label="編輯" title="編輯" onclick={() => startDraft("edit")}><Pencil class="size-4" aria-hidden="true" /></button>
                                <button type="button" class="row-button danger" aria-label="刪除" title="刪除" onclick={deleteSession}><Trash2 class="size-4" aria-hidden="true" /></button>
                            {/if}
                        </li>
                    {/each}
                </ul>
                <button type="button" class="menu-item quiet" onclick={() => startDraft("new")}><span class="lead"><Plus class="size-4" aria-hidden="true" /></span>新增 session</button>
                <div class="files">
                    <button type="button" class="menu-item quiet" disabled={store.liveCount === 0} title="備份全部 session 的成績" onclick={backUp}><span class="lead"><Download class="size-4" aria-hidden="true" /></span>備份成績</button>
                    <button type="button" class="menu-item quiet" onclick={() => (mode = "paste")}><span class="lead"><Upload class="size-4" aria-hidden="true" /></span>匯入成績</button>
                </div>
            {:else if view === "paste"}
                <div class="step-head"><p class="step-title">匯入成績</p></div>
                <button type="button" class="menu-item tall" onclick={() => fileInput?.click()} use:focusWithKeyboard>
                    <span class="lead"><FolderOpen class="size-4" aria-hidden="true" /></span>
                    <span>選檔案<span class="hint">CubeTime、csTimer 或本站的備份檔</span></span>
                </button>
                {#if typing}
                    <form onsubmit={importPasted}>
                        <textarea aria-label="要匯入的成績" placeholder="在這裡貼上從 CubeTime 複製的成績" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false" aria-invalid={pasteProblem !== ""} bind:value={pasted} oninput={() => (pasteProblem = "")} use:focusFirst></textarea>
                        <p class="problem" role="status">{pasteProblem}</p>
                        <div class="menu-form-actions">
                            <button type="button" class="text-button" onclick={showList}>取消</button>
                            <button type="submit" class="text-button strong" disabled={pasted.trim() === ""}>匯入</button>
                        </div>
                    </form>
                {:else}
                    <button type="button" class="menu-item tall" onclick={importClipboard}>
                        <span class="lead"><ClipboardPaste class="size-4" aria-hidden="true" /></span>
                        <span>貼上<span class="hint">從 CubeTime 複製的成績</span></span>
                    </button>
                    <p class="problem" role="status">{pasteProblem}</p>
                    <div class="menu-form-actions">
                        <button type="button" class="text-button" onclick={showList}>取消</button>
                    </div>
                {/if}
            {:else if view === "choose" && (shared || asked)}
                {#key asked}
                    <div class="step-head">
                        <p class="step-title">要放進哪個 session？</p>
                        <p class="step-note">{source}</p>
                        {#if shared?.noPenalties}<p class="step-note">{NO_PENALTIES}</p>{/if}
                    </div>
                    <ul>
                        {#each homes as s, i (s.id)}
                            <li class="row">
                                <button type="button" class="menu-item" onclick={() => chooseHome(s)} use:focusFirst={i === 0}>
                                    <EventIcon event={s.event} />
                                    {#if s.name !== EVENT_NAME[s.event]}<span class="sr-only">{EVENT_NAME[s.event]}</span>{/if}
                                    <span class="truncate">{s.name}</span>
                                </button>
                            </li>
                        {/each}
                    </ul>
                    {#if shared}
                        <button type="button" class="menu-item quiet" onclick={startSharedSession}><span class="lead"><Plus class="size-4" aria-hidden="true" /></span>新增 session</button>
                    {:else if asked && !homes.some((s) => s.id === asked.id)}
                        <button type="button" class="menu-item quiet" onclick={() => settle()}><span class="lead"><Plus class="size-4" aria-hidden="true" /></span><span class="truncate">新增「{asked.name}」</span></button>
                    {/if}
                {/key}
                <div class="menu-form-actions">
                    {#if filed && filed.at < filed.asks.length - 1}<button type="button" class="text-button rest" onclick={() => filed && importFiled(filed)}>其餘照原檔匯入</button>{/if}
                    <button type="button" class="text-button" onclick={stepBack}>上一步</button>
                </div>
            {:else if view === "report"}
                <div class="report" role="status">
                    <p class="report-title">{report.title}</p>
                    {#each report.notes as note (note)}<p class="muted">{note}</p>{/each}
                </div>
                <div class="menu-form-actions">
                    {#if report.undoable}<button type="button" class="text-button" onclick={undoImport}>復原</button>{/if}
                    <button type="button" class="text-button strong" disabled={importing} onclick={close}>好</button>
                </div>
            {:else}
                <form class="menu-form" onsubmit={submitDraft}>
                    {#if shared}
                        <p class="step-title">放進新的 session</p>
                        <p class="step-note">{source}</p>
                        {#if shared.noPenalties}<p class="step-note">{NO_PENALTIES}</p>{/if}
                    {/if}
                    <p class="event-name" class:strong={!shared} aria-hidden="true">{EVENT_NAME[draftEvent]}</p>
                    <div class="events" role="radiogroup" aria-label="項目">
                        {#each EVENTS as event (event)}
                            <label title={EVENT_NAME[event]}>
                                <input type="radio" name="event" value={event} aria-label={EVENT_NAME[event]} bind:group={draftEvent} use:focusChosen={event} />
                                <EventIcon {event} />
                            </label>
                        {/each}
                    </div>
                    <input type="text" aria-label="session 名稱" placeholder="{EVENT_NAME[draftEvent]} session" required aria-invalid={taken} bind:value={draft} maxlength={MAX_NAME_LENGTH} autocomplete="off" />
                    <div class="menu-form-actions">
                        <span class="taken" role="status">{taken ? "已經有這個名稱了" : ""}</span>
                        <button type="button" class="text-button" onclick={stepBack}>{shared ? "上一步" : "取消"}</button>
                        <button type="submit" class="text-button strong" disabled={!usable}>{shared ? "匯入" : mode === "new" ? "新增" : "儲存"}</button>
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
        font: 500 0.9375rem/1 var(--ui);
    }

    .session-name {
        overflow: hidden;
        line-height: 1.5;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .count {
        flex: none;
        font-size: 0.8125rem;
        line-height: 1.5;
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }

    .menu {
        pointer-events: auto;
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        z-index: 10;
        width: min(288px, calc(100vw - 40px));
        padding: 4px;
        border: 1px solid var(--line);
        border-radius: 12px;
        background: var(--panel);
        box-shadow: 0 12px 32px var(--shadow);
        font-size: 0.9375rem;
        animation: menu-in 0.15s ease-out;
    }

    @keyframes menu-in {
        from {
            opacity: 0;
            translate: 0 -4px;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .menu {
            animation: none;
        }
    }

    .menu button:focus-visible {
        outline-width: 1px;
        outline-offset: -1px;
    }

    .menu ul {
        max-height: 50dvh;
        overflow-y: auto;
    }

    .menu-item {
        display: flex;
        width: 100%;
        min-height: 36px;
        align-items: center;
        gap: 10px;
        padding: 0 10px;
        border-radius: 8px;
        text-align: left;
    }

    @media (hover: hover) {
        .menu-item:hover {
            background: var(--hover);
        }
    }

    .row {
        display: flex;
        border-radius: 8px;
    }

    .row .menu-item {
        flex: 1;
        min-width: 0;
    }

    .current {
        background: var(--hover);
    }

    .current .menu-item {
        font-weight: 600;
    }

    @media (hover: hover) {
        .current .menu-item:hover {
            background: none;
        }
    }

    .row-button {
        display: grid;
        flex: none;
        width: 36px;
        height: 36px;
        place-items: center;
        border-radius: 8px;
        color: var(--muted);
    }

    @media (hover: hover) {
        .row-button:hover {
            color: var(--ink);
        }
    }

    @media (hover: hover) {
        .row-button.danger:hover {
            color: var(--danger);
        }
    }

    .quiet {
        color: var(--muted);
    }

    .lead {
        display: grid;
        flex: none;
        width: 1.25rem;
        place-items: center;
    }

    .files {
        display: grid;
        grid-template-columns: 1fr 1fr;
        margin-top: 4px;
        padding-top: 4px;
        border-top: 1px solid var(--line);
    }

    .menu-item:disabled {
        opacity: 0.4;
    }

    .report {
        display: grid;
        gap: 6px;
        padding: 10px 10px 4px;
        font-size: 0.875rem;
        line-height: 1.25rem;
    }

    .report-title {
        font-size: 0.9375rem;
        font-weight: 600;
    }

    .menu-form {
        display: grid;
        gap: 6px;
        padding: 4px;
    }

    .event-name {
        padding: 2px 6px 0;
    }

    .event-name.strong {
        font-weight: 600;
    }

    .events {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
    }

    .events label {
        position: relative;
        display: grid;
        height: 44px;
        place-items: center;
        border-radius: 8px;
        font-size: 1rem;
        color: var(--muted);
        cursor: pointer;
    }

    .events :global(.icon) {
        width: 1.625rem;
        height: 1.625rem;
    }

    @media (hover: hover) {
        .events label:hover {
            color: var(--ink);
        }
    }

    .events label:has(:checked) {
        background: var(--hover);
        color: var(--ink);
    }

    .events label:has(:focus-visible) {
        outline: 1px solid var(--focus);
        outline-offset: -1px;
    }

    .events input {
        position: absolute;
        inset: 0;
        margin: 0;
        opacity: 0;
        cursor: pointer;
    }

    .menu :is(input, textarea)::placeholder {
        color: var(--muted);
    }

    .menu :is(input, textarea) {
        user-select: text;
        -webkit-user-select: text;
        -webkit-touch-callout: default;
        width: 100%;
        min-width: 0;
        min-height: 40px;
        padding: 0 10px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--bg);
        color: var(--ink);
        font: inherit;
        font-size: 1rem;
    }

    .menu :is(input, textarea):focus-visible {
        outline: none;
        border-color: var(--focus);
    }

    .menu textarea {
        display: block;
        margin-top: 4px;
        padding: 8px 10px;
        border-width: 1px 0 0;
        border-radius: 0;
        background: none;
        line-height: 1.5rem;
        resize: none;
    }

    .menu textarea:focus-visible {
        border-color: var(--line);
    }

    .problem {
        padding: 4px 10px;
        font-size: 0.8125rem;
        line-height: 1.25rem;
        color: var(--danger);
    }

    .problem:empty {
        display: none;
    }

    .step-head {
        display: grid;
        gap: 6px;
        padding: 6px 4px;
    }

    .step-title,
    .step-note {
        padding: 0 6px;
        line-height: 1.25rem;
    }

    .step-title {
        padding-top: 2px;
        font-weight: 600;
    }

    .step-note {
        color: var(--muted);
        font-size: 0.8125rem;
    }

    .menu-item.tall {
        min-height: 52px;
        line-height: 1.25rem;
    }

    .hint {
        display: block;
        color: var(--muted);
        font-size: 0.8125rem;
    }

    .rest {
        margin-right: auto;
    }

    .menu-form-actions {
        display: flex;
        justify-content: flex-end;
    }

    .taken {
        margin-right: auto;
        padding: 0 6px;
        align-self: center;
        font-size: 0.8125rem;
        color: var(--danger);
    }

    .menu-form-actions button {
        min-height: 36px;
    }
</style>
