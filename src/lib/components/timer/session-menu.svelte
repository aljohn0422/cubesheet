<script lang="ts">
    import { ChevronDown, Download, FolderOpen, Pencil, Plus, Trash2, Upload } from "lucide-svelte";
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
        onchange,
    }: {
        store: TimerStore | undefined;
        open?: boolean;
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
    }

    function close() {
        open = false;
        showList();
    }

    export function back() {
        if (mode !== "list" && !importing) return showList();
        close();
        button?.focus();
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
        if (first) node.focus();
    }

    function pickSession(id: string) {
        store?.selectSession(id);
        onchange();
        close();
    }

    const PROBLEM: Record<TransferProblem, string> = {
        unreadable: "讀不懂這些內容。可以匯入 CubeTime 的文字或 CSV、這裡的備份，或 csTimer 格式的檔案。",
        newer: "這個備份來自比較新的版本，請重新整理頁面再試一次。",
        empty: "裡面沒有成績。",
    };

    const NO_PENALTIES = "CSV 沒有記下 +2 和 DNF，這些也會當成一般成績。";

    let report = $state<{ title: string; notes: string[] }>({ title: "", notes: [] });
    let fileInput = $state<HTMLInputElement>();
    let importing = $state(false);
    let pasted = $state("");
    let pasteProblem = $state("");
    let shared = $state.raw<SharedTimes | null>(null);
    let filed = $state.raw<{ incoming: Incoming; waiting: Session[]; homes: Map<string, Session> } | null>(null);
    const asked = $derived(filed?.waiting[0]);
    const homes = $derived(shared ? homesFor(shared.events, shared.name) : asked ? homesFor(alikeEvents(asked.event), asked.name, asked.id) : []);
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
            fail("讀不到這個檔案，請再試一次。");
        }
    }

    function importPasted(e: SubmitEvent) {
        e.preventDefault();
        takeText(pasted);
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
        if (times) return fail(times.untimed ? "裡面只有 DNF，CubeTime 沒有附上時間，沒辦法加入。" : PROBLEM.empty);
        let incoming: Incoming;
        try {
            incoming = readTransfer(text);
        } catch (error) {
            return fail(PROBLEM[error instanceof TransferError ? error.problem : "unreadable"]);
        }
        const waiting = incoming.fromBackup ? [] : incoming.sessions.filter((s) => homesFor(alikeEvents(s.event), s.name, s.id).length);
        if (!waiting.length) {
            await importIncoming(incoming);
            return;
        }
        filed = { incoming, waiting, homes: new Map() };
        mode = "choose";
    }

    function chooseHome(home: Session) {
        if (shared) importShared(home);
        else settle(home);
    }

    function settle(home?: Session) {
        if (!filed || !asked) return;
        const next = { ...filed, waiting: filed.waiting.slice(1), homes: new Map(filed.homes) };
        if (home && home.id !== asked.id) next.homes.set(asked.id, home);
        if (next.waiting.length) filed = next;
        else importFiled(next);
    }

    async function importFiled({ incoming, homes }: { incoming: Incoming; homes: Map<string, Session> }) {
        if (!store) return;
        const added = await importIncoming(rehouse(incoming, homes, store.solves));
        const [home] = homes.values();
        if (!added || incoming.sessions.length !== 1 || !home || store.current?.id === home.id) return;
        store.selectSession(home.id);
        onchange();
    }

    async function importShared(target: Session | { name: string; event: EventId }) {
        if (!store || !shared) return;
        const { untimed } = shared;
        const incoming = placeShared(shared, target, store.solves);
        const added = await importIncoming(incoming, untimed);
        const home = "id" in target ? target.id : incoming.sessions[0]?.id;
        if (!added || !home || store.current?.id === home) return;
        store.selectSession(home);
        onchange();
    }

    async function importIncoming(incoming: Incoming, untimed = 0): Promise<number> {
        if (!store) return 0;
        importing = true;
        open = true;
        report = { title: "正在存成績…", notes: [] };
        let count = 0;
        try {
            const before = store.current?.id;
            const { added, known, replaced } = await store.importRecords(incoming, (saved, total) => {
                report = { title: `正在存 ${amount(saved)} / ${amount(total)}`, notes: ["存好之前先不要離開這一頁。"] };
            });
            count = added;
            if (store.current?.id !== before) onchange();
            report = {
                title: added ? `加入 ${amount(added)} 次成績` : "沒有新的成績",
                notes: [
                    known ? `${amount(known)} 次原本就有` : "",
                    incoming.elsewhere ? `其中 ${amount(incoming.elsewhere)} 次在別的 session，沒有搬過來` : "",
                    replaced ? `其中 ${amount(replaced)} 次取代了原本沒有日期的紀錄` : "",
                    untimed ? `${amount(untimed)} 次 DNF 沒有附上時間，沒有加入` : "",
                    incoming.otherEvents ? `${amount(incoming.otherEvents)} 次是這裡沒有的項目，沒有加入` : "",
                    incoming.broken ? `${amount(incoming.broken)} 次讀不懂，沒有加入` : "",
                ].filter(Boolean),
            };
        } catch {
            report = { title: "沒有匯入", notes: ["成績沒有存完。請確認瀏覽器允許儲存資料，再匯入一次。"] };
        }
        importing = false;
        mode = "report";
        open = true;
        return count;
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

<svelte:window onpointerdown={closeOutside} onbeforeunload={(e) => importing && e.preventDefault()} />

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
                <form class="menu-form" onsubmit={importPasted}>
                    <textarea aria-label="要匯入的成績" placeholder="貼上從 CubeTime 複製的成績" rows="6" autocomplete="off" autocapitalize="off" spellcheck="false" aria-invalid={pasteProblem !== ""} bind:value={pasted} oninput={() => (pasteProblem = "")} use:focusFirst></textarea>
                    <p class="problem" role="status">{pasteProblem}</p>
                    <div class="menu-form-actions">
                        <button type="button" class="text-button file-button" title="CubeTime 的 CSV、這裡的備份，或 csTimer 格式的檔案" onclick={() => fileInput?.click()}><FolderOpen class="size-4" aria-hidden="true" />選檔案</button>
                        <button type="button" class="text-button" onclick={showList}>取消</button>
                        <button type="submit" class="text-button strong" disabled={pasted.trim() === ""}>匯入</button>
                    </div>
                </form>
            {:else if view === "choose" && (shared || asked)}
                {#key asked}
                    {#if shared}
                        <p class="choose-title">{amount(shared.solves.length)} 次成績要放進</p>
                    {:else if filed && asked}
                        <p class="choose-title">「{asked.name}」的 {amount(filed.incoming.solves.filter((s) => s.sessionId === asked.id).length)} 次成績要放進</p>
                    {/if}
                    {#if shared?.noPenalties}<p class="choose-title">{NO_PENALTIES}</p>{/if}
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
                    {#if filed && filed.waiting.length > 1}<button type="button" class="text-button file-button" onclick={() => filed && importFiled(filed)}>剩下的照檔案分</button>{/if}
                    <button type="button" class="text-button" onclick={showList}>取消</button>
                </div>
            {:else if view === "report"}
                <div class="report" role="status">
                    <p class="report-title">{report.title}</p>
                    {#each report.notes as note (note)}<p class="muted">{note}</p>{/each}
                </div>
                <div class="menu-form-actions">
                    <button type="button" class="text-button strong" disabled={importing} onclick={close}>好</button>
                </div>
            {:else}
                <form class="menu-form" onsubmit={submitDraft}>
                    {#if shared}<p class="choose-title">{amount(shared.solves.length)} 次成績放進新的 session</p>{/if}
                    {#if shared?.noPenalties}<p class="choose-title">{NO_PENALTIES}</p>{/if}
                    <p class="event-name" aria-hidden="true">{EVENT_NAME[draftEvent]}</p>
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
                        <span class="taken" role="status">{taken ? "這個名稱用過了" : ""}</span>
                        <button type="button" class="text-button" onclick={showList}>取消</button>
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

    .menu-item:focus-visible {
        outline-offset: -2px;
    }

    .menu-item:hover {
        background: var(--hover);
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

    .current .menu-item:hover {
        background: none;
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

    .row-button:hover {
        color: var(--ink);
    }

    .row-button.danger:hover {
        color: var(--danger);
    }

    .row-button:focus-visible {
        outline-offset: -2px;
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

    .events label:hover {
        color: var(--ink);
    }

    .events label:has(:checked) {
        background: var(--hover);
        color: var(--ink);
    }

    .events label:has(:focus-visible) {
        outline: 2px solid var(--focus);
        outline-offset: -2px;
    }

    .events input {
        position: absolute;
        inset: 0;
        margin: 0;
        opacity: 0;
        cursor: pointer;
    }

    .menu-form :is([type="text"], textarea)::placeholder {
        color: var(--muted);
    }

    .menu-form :is([type="text"], textarea) {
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

    .menu-form textarea {
        display: block;
        padding: 8px 10px;
        line-height: 1.5rem;
        resize: none;
    }

    .problem {
        padding: 0 6px;
        font-size: 0.8125rem;
        line-height: 1.25rem;
        color: var(--danger);
    }

    .problem:empty {
        display: none;
    }

    .choose-title {
        padding: 6px 10px;
        color: var(--muted);
        font-size: 0.875rem;
        line-height: 1.25rem;
    }

    .menu-form .choose-title {
        padding: 2px 6px 0;
    }

    .file-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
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
