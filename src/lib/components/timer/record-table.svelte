<script lang="ts">
    import { averageOf, AVERAGE_SIZES, bestRow, type AverageSize, type Look, type Row } from "$lib/timer/history";
    import { formatResult, type Result } from "$lib/timer/stats";

    let {
        rows,
        look,
        onsolve,
        onaverage,
    }: {
        rows: Row[];
        look: Look | null;
        onsolve: (id: string) => void;
        onaverage: (look: Look, from: HTMLElement) => void;
    } = $props();

    const KINDS = [
        { key: "best", label: "最佳" },
        { key: "now", label: "目前" },
    ] as const;

    interface Cell {
        n: AverageSize | 1;
        value: Result | null;
        id: string | null;
    }

    const lines = $derived.by(() => {
        const cell = (n: Cell["n"], kind: (typeof KINDS)[number]["key"]): Cell => {
            const of = (row: Row) => (n === 1 ? row.result : averageOf(row, n));
            const row = kind === "best" ? bestRow(rows, of) : rows.at(-1);
            return { n, value: row ? of(row) : null, id: row?.solve.id ?? null };
        };
        return KINDS.map((kind) => ({ ...kind, cells: [1 as const, ...AVERAGE_SIZES].map((n) => cell(n, kind.key)) }));
    });
    const long = $derived(lines.some((line) => line.cells.some((c) => formatResult(c.value).length > 5)));

    const nameOf = (n: Cell["n"]) => (n === 1 ? "單次" : `ao${n}`);

    function open(cell: Cell, at: "best" | "now", from: HTMLElement) {
        if (cell.n !== 1) onaverage({ n: cell.n, at }, from);
        else if (cell.id) onsolve(cell.id);
    }
</script>

<table class:long>
    <thead>
        <tr>
            <td></td>
            {#each lines[0].cells as c (c.n)}<th scope="col">{nameOf(c.n)}</th>{/each}
        </tr>
    </thead>
    <tbody>
        {#each lines as line (line.key)}
            <tr class={line.key}>
                <th scope="row">{line.label}</th>
                {#each line.cells as c (c.n)}
                    {@const on = look !== null && look.n === c.n && look.at === line.key}
                    <td>
                        <button
                            type="button"
                            class:on
                            disabled={c.value === null}
                            aria-label="{line.label}{c.n === 1 ? '' : ' '}{nameOf(c.n)} {formatResult(c.value)}，{c.n === 1 ? '看這一次' : '看是哪幾次'}"
                            onclick={(e) => open(c, line.key, e.currentTarget)}>{formatResult(c.value)}</button
                        >
                    </td>
                {/each}
            </tr>
        {/each}
    </tbody>
</table>

<style>
    table {
        width: 100%;
        max-width: 560px;
        margin: 12px 0 16px;
        table-layout: fixed;
        border-collapse: collapse;
    }

    th,
    td {
        padding: 0;
        text-align: right;
    }

    th {
        font: 500 13px/20px var(--ui);
        color: var(--muted);
    }

    thead th {
        padding: 0 8px 4px 0;
    }

    thead td,
    tbody th {
        width: 40px;
        text-align: left;
    }

    tbody tr {
        border-top: 1px solid var(--line);
    }

    button {
        width: 100%;
        height: 44px;
        padding-right: 8px;
        border-radius: 8px;
        text-align: right;
        font: 500 16px/1 var(--mono);
        font-variant-numeric: tabular-nums;
        letter-spacing: -0.04em;
        white-space: nowrap;
    }

    .best button {
        font-weight: 700;
        color: var(--best);
    }

    button:disabled {
        font-weight: 500;
        color: var(--muted);
    }

    button.on {
        background: var(--hover);
    }

    button:focus-visible {
        outline-offset: -2px;
    }

    .long button {
        padding-right: 4px;
        font-size: clamp(11px, 3.4vw, 16px);
    }

    .long thead th {
        padding: 0 4px 4px 0;
    }
</style>
