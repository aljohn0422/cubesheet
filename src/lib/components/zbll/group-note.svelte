<script lang="ts">
    import { page } from "$app/state";
    import { anchorHref, anchorId } from "$lib/anchor";
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { presentCase } from "$lib/case-presentation";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import CaseDialog from "$lib/components/cube/case-dialog.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import { noteOf, RIGHT_SIDE, type GroupNote, type NoteCase } from "$lib/data/zbll-notes";

    let { note }: { note: GroupNote } = $props();

    const cases = $derived(note.rows.flatMap((row) => row.cases).filter((c) => !c.otherSide));
    const letter = (chain: number) => String.fromCharCode(65 + chain);
    const inOrder = $derived(note.chains.flat());

    function relation(a: NoteCase | undefined, b: NoteCase | undefined) {
        if (a?.otherSide || b?.otherSide) return undefined;
        if (a && b?.from?.name === a.name) return b.from.relation;
        return b && a?.from?.name === b.name ? a.from.relation : undefined;
    }

    function sourceHref(name: string) {
        const group = noteOf(name)?.group ?? "";
        const query = new URLSearchParams({ set: group.replace(/ ?\d+$/, ""), group });
        return anchorHref(name, `?${query}`);
    }

    function placed(c: NoteCase, row: number, column: number) {
        const index = note.chains.findIndex((names) => names.includes(c.name));
        const chain = note.chains[index];
        const next = chain[chain.indexOf(c.name) + 1];
        const beside = [note.rows[row].cases[column - 1], note.rows[row].cases[column + 1]];
        const around = [...beside, note.rows[row - 1]?.cases[column], note.rows[row + 1]?.cases[column]];
        const apart = !around.some((other) => other && !other.otherSide && other.name === c.from?.name);
        return {
            letter: letter(index),
            order: c.otherSide ? 2 * inOrder.indexOf(chain[chain.length - 1]) + 1 : 2 * inOrder.indexOf(c.name),
            opens: !c.otherSide && chain[0] === c.name && inOrder[0] !== c.name,
            from: apart ? c.from : undefined,
            inGroup: inOrder.includes(c.from?.name ?? ""),
            next: c.otherSide ? undefined : relation(c, cases.find(({ name }) => name === next)),
            right: relation(c, beside[1]),
            below: relation(c, note.rows[row + 1]?.cases[column]),
        };
    }
</script>

{#snippet link(text: string | undefined, place: string)}
    {#if text}
        <span class="pointer-events-none rounded-full border border-line bg-white px-2 text-xs font-medium leading-[1.375rem] text-fg {place}">{text}</span>
    {/if}
{/snippet}

<section aria-label="筆記">
    <div class="ruled-frame">
        <div class="ruled-grid grid md:grid-cols-[5rem_repeat(3,minmax(0,1fr))]">
            {#each note.rows as row, r (row.right)}
                <div class="relative flex items-start justify-center bg-soft pt-8 max-md:hidden">
                    <CaseDiagram setup={presentCase(row.cases[0]).main.setup} stage="ll" size={56} only={RIGHT_SIDE} />
                    <span class="sr-only">{row.says}</span>
                </div>
                {#each row.cases as c, column (c.name)}
                    {@const line = presentCase(c).main}
                    {@const at = placed(c, r, column)}
                    <div
                        id={c.otherSide ? undefined : anchorId(c.name)}
                        class="relative flex max-md:order-[var(--order)] {at.opens ? 'max-md:border-t-8 max-md:border-t-soft' : ''}"
                        style="--order: {at.order}"
                    >
                        <Dialog.Root>
                            <Dialog.Trigger
                                aria-label="{at.letter} {c.name}：{c.alg}"
                                class="absolute inset-0 transition-colors {c.from || c.otherSide
                                    ? 'hover:bg-soft active:bg-mute'
                                    : 'bg-brand-soft hover:bg-brand/25 active:bg-brand/40'} {page.url.hash === anchorHref(c.name) && !c.otherSide ? 'ring-2 ring-inset ring-brand-text' : ''}"
                            />
                            <div class="pointer-events-none relative flex w-full items-center gap-4 px-4 py-5 md:flex-col md:gap-2 md:px-1.5 md:text-center">
                                <CaseDiagram setup={line.setup} stage="ll" size={80} />
                                <div class="min-w-0">
                                    <p class="mb-0.5 flex items-center gap-2 text-sm font-semibold text-fg md:justify-center">
                                        <span class="min-w-6 rounded px-1.5 text-center font-bold {c.from || c.otherSide ? 'bg-mute' : 'bg-brand'}">{at.letter}</span>
                                        {c.name}
                                        {#if at.from}
                                            <a
                                                href={sourceHref(at.from.name)}
                                                class="pointer-events-auto relative whitespace-nowrap rounded-full border border-line bg-white px-2 text-xs font-medium leading-[1.375rem] text-brand-text transition-colors after:absolute after:-inset-2.5 hover:bg-soft {at.inGroup ? 'max-md:hidden' : ''}"
                                                >{at.from.name} {at.from.relation}</a
                                            >
                                        {/if}
                                    </p>
                                    <p class="text-balance text-base leading-[1.625rem] md:text-sm md:leading-6"><AlgText alg={c.alg} /></p>
                                </div>
                            </div>
                            <CaseDialog title={c.name} {line} stage="ll" />
                        </Dialog.Root>
                        {@render link(at.next, "absolute z-10 bottom-0 left-14 -translate-x-1/2 translate-y-1/2 md:hidden")}
                        {@render link(at.right, "absolute z-10 right-0 top-12 translate-x-1/2 max-md:hidden")}
                        {@render link(at.below, "absolute z-10 bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 max-md:hidden")}
                    </div>
                {/each}
            {/each}
        </div>
    </div>
</section>
