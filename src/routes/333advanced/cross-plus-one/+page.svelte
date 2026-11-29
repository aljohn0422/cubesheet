<script lang="ts">
    import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from "lucide-svelte";
    import Section from "$lib/components/section.svelte";
    import Segmented from "$lib/components/segmented.svelte";
    import Watch from "$lib/components/cross1/watch.svelte";
    import { crossExamples, type CrossExample } from "$lib/data/cross-plus-one";

    const groups = [
        {
            key: "all",
            label: "全部",
            note: "三種開局都列出來。點欄位標題可以排序。",
            examples: crossExamples,
        },
        {
            key: "cross",
            label: "十字",
            note: "十字做完，再接第一組。只收 6 步以上的十字。",
            examples: crossExamples.filter((e) => !e.cross.pairs.length),
        },
        {
            key: "xcross",
            label: "xcross",
            note: "做十字時，順便放好一組 F2L。",
            examples: crossExamples.filter((e) => e.cross.pairs.length === 1),
        },
        {
            key: "xxcross",
            label: "xxcross",
            note: "做十字時，順便放好兩組 F2L。",
            examples: crossExamples.filter((e) => e.cross.pairs.length > 1),
        },
    ];

    const total = (e: CrossExample) => e.f2l.reduce((n, s) => n + s.stm, e.cross.stm);

    type SortKey = "solver" | "time" | "cross" | "total";
    const sortValue: Record<SortKey, (e: CrossExample) => string | number> = {
        solver: (e) => e.solver,
        time: (e) => Number(e.time),
        cross: (e) => e.cross.stm,
        total,
    };

    let groupKey = $state("cross");
    const group = $derived(groups.find((g) => g.key === groupKey) ?? groups[0]);
    let query = $state("");
    let sortKey = $state<SortKey>("total");
    let ascending = $state(true);
    let current = $state(crossExamples[0]);

    const rows = $derived.by(() => {
        const q = query.trim().toLowerCase();
        const value = sortValue[sortKey];
        return group.examples
            .filter((e) => !q || `${e.solver} ${e.comp}`.toLowerCase().includes(q))
            .sort((a, b) => {
                const [x, y] = [value(a), value(b)];
                const order = typeof x === "string" ? x.localeCompare(String(y)) : x - (y as number);
                return ascending ? order : -order;
            });
    });

    function selectGroup(key: string) {
        groupKey = key;
        current = rows[0] ?? current;
    }

    function sortBy(key: SortKey) {
        ascending = sortKey === key ? !ascending : true;
        sortKey = key;
    }

    const sortState = (key: SortKey) => (sortKey === key ? (ascending ? "ascending" : "descending") : "none");
    const th = "sticky top-0 z-10 whitespace-nowrap px-2 first:pl-3 last:pr-3 sm:px-3 sm:first:pl-4 sm:last:pr-4";
    const td = "whitespace-nowrap border-t border-divider px-2 py-2.5 tabular-nums first:pl-3 last:pr-3 sm:px-3 sm:first:pl-4 sm:last:pr-4";
</script>

{#snippet sortHeader(key: SortKey, label: string)}
    <th scope="col" aria-sort={sortState(key)} class="{th} {key === 'solver' ? '' : 'text-right'}">
        <button
            type="button"
            class="inline-flex min-h-11 items-center gap-1 hover:text-fg {sortKey === key ? 'text-fg' : ''}"
            onclick={() => sortBy(key)}
        >
            {label}
            {#if sortKey !== key}
                <ArrowUpDown class="size-3.5 opacity-60" aria-hidden="true" />
            {:else if ascending}
                <ArrowUp class="size-3.5" aria-hidden="true" />
            {:else}
                <ArrowDown class="size-3.5" aria-hidden="true" />
            {/if}
        </button>
    </th>
{/snippet}

<Section title="高手示範" count={crossExamples.length}>
    <Segmented
        label="開局方式"
        class="overflow-x-auto"
        tabClass="shrink-0"
        options={groups.map((g) => ({ value: g.key, label: g.label, count: g.examples.length }))}
        value={groupKey}
        onselect={selectGroup}
    />

    <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-fg-2">{group.note}</p>
        <label class="relative w-full sm:w-64">
            <span class="sr-only">搜尋選手或比賽</span>
            <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-2" aria-hidden="true" />
            <input
                type="search"
                bind:value={query}
                placeholder="搜尋選手或比賽"
                autocomplete="off"
                class="h-11 w-full rounded-lg border border-divider bg-soft pl-9 pr-11 text-sm [&::-webkit-search-cancel-button]:appearance-none text-fg placeholder:text-fg-2 focus:border-brand-text focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand"
            />
            {#if query}
                <button
                    type="button"
                    class="absolute right-0 top-0 inline-flex size-11 items-center justify-center rounded-lg text-fg-2 hover:text-fg"
                    aria-label="清除搜尋"
                    onclick={() => (query = "")}
                >
                    <X class="size-4" aria-hidden="true" />
                </button>
            {/if}
        </label>
    </div>

    <div class="mt-4 max-h-[min(25rem,60dvh)] overflow-auto overscroll-contain rounded-lg border border-divider">
        <table class="data-table w-full border-separate border-spacing-0 text-left text-sm">
            <caption class="sr-only">{group.label}的示範，共 {rows.length} 筆</caption>
            <thead>
                <tr>
                    {@render sortHeader("solver", "選手")}
                    {@render sortHeader("time", "時間")}
                    {@render sortHeader("cross", "十字")}
                    <th scope="col" class="{th} hidden text-right sm:table-cell">前兩組</th>
                    {@render sortHeader("total", "合計")}
                    <th scope="col" class="{th} hidden md:table-cell">比賽</th>
                </tr>
            </thead>
            <tbody>
                {#each rows as example (example.id)}
                    {@const selected = example.id === current.id}
                    <tr
                        class="cursor-pointer transition-colors [&:first-child>td]:border-t-0 {selected
                            ? 'bg-brand-soft text-brand-deep'
                            : 'hover:bg-soft'}"
                        onclick={() => (current = example)}
                    >
                        <td class={td}>
                            <button type="button" aria-pressed={selected} class="whitespace-normal text-left font-semibold">{example.solver}</button>
                            <span class="block max-w-[7rem] truncate text-xs md:hidden {selected ? '' : 'text-fg-2'}">{example.comp}</span>
                        </td>
                        <td class="{td} text-right">{example.time} 秒</td>
                        <td class="{td} text-right">{example.cross.stm}</td>
                        <td class="{td} hidden text-right sm:table-cell {selected ? '' : 'text-fg-2'}">
                            {example.f2l.length ? example.f2l.map((s) => s.stm).join(" + ") : "—"}
                        </td>
                        <td class="{td} text-right font-semibold">{total(example)}</td>
                        <td class="{td} hidden max-w-[14rem] truncate md:table-cell {selected ? '' : 'text-fg-2'}">{example.comp}</td>
                    </tr>
                {:else}
                    <tr>
                        <td colspan="99" class="px-4 py-8 text-center text-fg-2">
                            找不到符合「{query}」的示範。
                            <button type="button" class="button-alt mt-3 flex mx-auto" onclick={() => (query = "")}>清除搜尋</button>
                        </td>
                    </tr>
                {/each}
            </tbody>
        </table>
    </div>

    {#if !rows.some((e) => e.id === current.id)}
        <p class="mt-3 text-sm text-fg-2">
            下面播放的是 {current.solver} {current.time} 秒那一筆，它不在目前的列表裡。
        </p>
    {/if}

    <div class="mt-6">
        <p class="text-sm font-semibold text-fg">打亂（白色朝上、綠色朝前）</p>
        <p class="mt-2 rounded-lg bg-soft px-4 py-3 alg">{current.scramble}</p>
    </div>

    <div class="mt-8">
        <Watch example={current} />
    </div>

    <p class="mt-10 text-sm text-fg-2">
        {current.solver}，{current.comp}（{current.date}），{current.time} 秒。Reconstruction：{current.reconstructor}，
        <a href={current.url} class="doc-link" target="_blank" rel="noopener">reco.nz #{current.id}</a>
    </p>
</Section>
