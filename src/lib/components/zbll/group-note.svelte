<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { presentCase } from "$lib/case-presentation";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import CaseDialog from "$lib/components/cube/case-dialog.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import Section from "$lib/components/section.svelte";
    import { RIGHT_SIDE, type GroupNote, type NoteCase } from "$lib/data/zbll-notes";

    let { note }: { note: GroupNote } = $props();

    const cases = $derived(note.rows.flatMap((row) => row.cases));
    const letter = (chain: number) => String.fromCharCode(65 + chain);
    const inOrder = $derived(note.chains.flat());

    function relation(a: NoteCase | undefined, b: NoteCase | undefined) {
        if (a && b?.from?.name === a.name) return b.from.relation;
        return b && a?.from?.name === b.name ? a.from.relation : undefined;
    }

    function placed(c: NoteCase, row: number, column: number) {
        const index = note.chains.findIndex((names) => names.includes(c.name));
        const chain = note.chains[index];
        const next = chain[chain.indexOf(c.name) + 1];
        return {
            letter: letter(index),
            order: inOrder.indexOf(c.name),
            opens: chain[0] === c.name && inOrder[0] !== c.name,
            next: relation(c, cases.find(({ name }) => name === next)),
            right: relation(c, note.rows[row].cases[column + 1]),
            below: relation(c, note.rows[row + 1]?.cases[column]),
        };
    }
</script>

{#snippet link(text: string | undefined, place: string)}
    {#if text}
        <span
            class="pointer-events-none absolute z-10 rounded-full border border-line bg-white px-2 text-xs font-medium leading-[1.375rem] text-fg {place}"
            >{text}</span
        >
    {/if}
{/snippet}

<Section title="筆記">
    <p class="mb-3 leading-7">轉到{note.hold}，先看右邊中間，再看前面中間。</p>
    <ul class="mb-5 space-y-1 text-sm leading-6">
        <li><span class="mr-2 rounded bg-brand-soft px-1.5 py-0.5 font-semibold text-brand-deep">黃底</span>要背的，{letter(0)} 到 {letter(note.chains.length - 1)} 每組一條</li>
        <li><span class="mr-2 font-semibold">倒轉</span>從最後一步做回來，每一步方向相反</li>
        <li><span class="mr-2 font-semibold">反手</span>順序一樣，每一步方向相反</li>
    </ul>

    <div class="ruled-frame">
        <div class="ruled-grid grid md:grid-cols-[5rem_repeat(3,minmax(0,1fr))]">
            {#each note.rows as row, r (row.right)}
                <div class="relative flex items-center justify-center bg-soft max-md:hidden">
                    <CaseDiagram setup={presentCase(row.cases[0]).main.setup} stage="ll" size={56} only={RIGHT_SIDE} />
                    <span class="sr-only">{row.says}</span>
                </div>
                {#each row.cases as c, column (c.name)}
                    {@const line = presentCase(c).main}
                    {@const at = placed(c, r, column)}
                    <div
                        class="relative flex max-md:order-[var(--order)] {at.opens ? 'max-md:border-t-8 max-md:border-t-soft' : ''}"
                        style="--order: {at.order}"
                    >
                        <Dialog.Root>
                            <Dialog.Trigger
                                class="flex w-full items-center gap-4 px-4 py-5 text-left transition-colors md:flex-col md:gap-2 md:px-1.5 md:text-center {c.from
                                    ? 'hover:bg-soft active:bg-mute'
                                    : 'bg-brand-soft hover:bg-brand/25 active:bg-brand/40'}"
                            >
                                <CaseDiagram setup={line.setup} stage="ll" size={80} />
                                <span class="min-w-0">
                                    <span class="mb-0.5 flex items-center gap-2 text-sm font-semibold text-fg md:justify-center">
                                        <span class="min-w-6 rounded px-1.5 text-center font-bold {c.from ? 'bg-mute' : 'bg-brand'}">{at.letter}</span>
                                        {c.name}
                                    </span>
                                    <span class="block text-base leading-[1.625rem] md:text-sm md:leading-6">
                                        {#each c.lines as text, i}
                                            <span class="block"><AlgText alg={i ? text : `${c.turn} ${text}`} /></span>
                                        {/each}
                                    </span>
                                </span>
                            </Dialog.Trigger>
                            <CaseDialog title={c.name} {line} stage="ll" />
                        </Dialog.Root>
                        {@render link(at.next, "bottom-0 left-14 -translate-x-1/2 translate-y-1/2 md:hidden")}
                        {@render link(at.right, "right-0 top-12 translate-x-1/2 max-md:hidden")}
                        {@render link(at.below, "bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 max-md:hidden")}
                    </div>
                {/each}
            {/each}
        </div>
    </div>
</Section>
