<script lang="ts">
    import { X } from "lucide-svelte";
    import CubeConnector from "$lib/components/smart-cube/cube-connector.svelte";
    import { keptChecks } from "$lib/timer/check-store";
    import { download, zipped } from "$lib/timer/zip";
    import { grouped, type CheckRow } from "$lib/timer/check-log";

    interface Props {
        rows: CheckRow[];
        onclose: () => void;
    }

    let { rows, onclose }: Props = $props();

    const groups = $derived(grouped(rows));
    const percent = (right: number, all: number) => (all ? `${Math.round((right / all) * 100)}%` : "—");

    function shown(dialog: HTMLDialogElement) {
        dialog.showModal();
        dialog.focus();
    }

    async function save() {
        const kept = await keptChecks().catch(() => []);
        const files: [string, string][] = [["checks.json", JSON.stringify(rows)], ...kept];
        download("cubesheet-checks.zip", await zipped(files.map(([name, json]) => [name, new Blob([json])])));
    }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
    use:shown
    tabindex="-1"
    aria-label="智能方塊"
    {onclose}
    onkeydown={(e) => e.stopPropagation()}
    onkeyup={(e) => e.stopPropagation()}
    onclick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
>
    <div class="body">
        <header>
            <h2>智能方塊</h2>
            <button type="button" class="close" aria-label="關閉" onclick={(e) => e.currentTarget.closest("dialog")?.close()}><X class="size-5" aria-hidden="true" /></button>
        </header>
        <CubeConnector />
        {#if groups.length}
            <table>
                <thead><tr><th>版本</th><th>解析度</th><th>視角</th><th>全對</th><th>步驟</th></tr></thead>
                <tbody>
                    {#each groups as group (group.version + group.size + group.angle)}
                        <tr>
                            <td>{group.version}</td>
                            <td>{group.size}</td>
                            <td>{group.angle}</td>
                            <td>{group.right}/{group.solves}</td>
                            <td>{percent(group.steps - group.off, group.steps)}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
            <button type="button" class="text" onclick={save}>匯出</button>
        {/if}
    </div>
</dialog>

<style>
    dialog {
        width: min(560px, calc(100vw - 32px));
        max-height: calc(100dvh - 32px);
        margin: auto;
        padding: 0;
        border: 0;
        border-radius: 20px;
        background: var(--panel);
        color: var(--ink);
        overflow: auto;
    }
    dialog:focus {
        outline: none;
    }
    dialog::backdrop {
        background: rgb(0 0 0 / 0.4);
    }
    .body {
        padding: 20px 28px 28px;
    }
    header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 12px;
    }
    h2 {
        margin: 0;
        font-size: 1.125rem;
        font-weight: 600;
    }
    .close {
        display: inline-grid;
        place-items: center;
        width: 44px;
        height: 44px;
        margin-right: -12px;
    }
    table {
        width: 100%;
        margin-top: 24px;
        border-collapse: collapse;
        font-size: 0.9375rem;
        font-variant-numeric: tabular-nums;
    }
    th {
        font-weight: 400;
        color: var(--muted);
    }
    th,
    td {
        padding: 8px 12px 8px 0;
        text-align: left;
        white-space: nowrap;
    }
    th:nth-child(n + 4),
    td:nth-child(n + 4) {
        padding-right: 0;
        text-align: right;
    }
    .text {
        min-height: 44px;
        text-decoration: underline;
        text-underline-offset: 4px;
    }
</style>
