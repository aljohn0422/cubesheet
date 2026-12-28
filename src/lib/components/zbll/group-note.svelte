<script lang="ts">
    import * as Dialog from "$lib/components/ui/dialog/index.js";
    import { presentCase } from "$lib/case-presentation";
    import CaseGrid from "$lib/components/case-grid.svelte";
    import CaseDialog from "$lib/components/cube/case-dialog.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import Vis2dCard from "$lib/components/cube/vis2dCard.svelte";
    import Section from "$lib/components/section.svelte";
    import { COLOR_NAMES, FACE_COLORS } from "$lib/cube/faces";
    import type { Face } from "$lib/cube/orientation";
    import { EDGE_COLORS, edgesSeen, GUIDES, isSandwich, LOOK_AT, type GroupNote, type NoteCase } from "$lib/data/zbll-notes";

    let { note }: { note: GroupNote } = $props();

    const cases = $derived(
        note.families.flatMap((family) => family.cases.map((c) => ({ ...c, family: family.label, line: presentCase(c).main, ...edgesSeen(c) }))),
    );
    const caseAt = (right: Face, front: Face) => cases.find((c) => c.right === right && c.front === front);
    const paired = $derived(note.families.filter((family) => family.cases.length > 1));
    const alone = $derived(note.families.filter((family) => family.cases.length === 1).flatMap((family) => family.cases));
</script>

{#snippet edgeColor({ face, says }: { face: Face; says: string })}
    <span class="inline-flex flex-col items-center gap-1 align-middle sm:flex-row sm:gap-1.5">
        <span class="size-3.5 rounded-sm" style="background-color: {FACE_COLORS[face]}"></span>
        <span class="sr-only">{COLOR_NAMES[face]}</span>
        <span class="text-xs font-medium text-fg-2">{says}</span>
    </span>
{/snippet}

{#snippet cards(shown: NoteCase[])}
    <CaseGrid>
        {#each shown as { name, zbll, alg, setup } (name)}
            <Vis2dCard {name} {alg} {setup} aside={zbll} stage="ll" tinted={isSandwich} />
        {/each}
    </CaseGrid>
{/snippet}

<Section title="怎麼認">
    <div class="mb-5 flex items-center gap-4">
        <CaseDiagram setup={cases[0].line.setup} stage="ll" size={96} only={GUIDES} ask={LOOK_AT} />
        <p class="leading-7">轉到右邊兩個角同色，再看右邊中間和前面中間。</p>
    </div>

    <div class="ruled-frame">
        <table class="w-full table-fixed border-separate border-spacing-0 text-center">
            <thead>
                <tr class="bg-soft">
                    <th scope="col" class="w-[3.75rem] px-1 py-2 text-xs font-semibold leading-4 text-fg sm:w-28">
                        <span class="block text-right sm:pr-2">前中</span>
                        <span class="block text-left sm:pl-2">右中</span>
                    </th>
                    {#each EDGE_COLORS as edge (edge.face)}
                        <th scope="col" class="border-l border-divider px-0.5 py-2.5">{@render edgeColor(edge)}</th>
                    {/each}
                </tr>
            </thead>
            <tbody>
                {#each EDGE_COLORS as row (row.face)}
                    <tr>
                        <th scope="row" class="border-t border-divider bg-soft px-0.5">{@render edgeColor(row)}</th>
                        {#each EDGE_COLORS as column (column.face)}
                            {@const c = caseAt(row.face, column.face)}
                            <td class="border-l border-t border-divider p-0 align-top {c ? '' : 'bg-soft'}">
                                {#if c}
                                    <Dialog.Root>
                                        <Dialog.Trigger
                                            class="flex w-full flex-col items-center gap-1 px-0.5 pb-2 pt-3 transition-colors hover:bg-soft active:bg-mute"
                                            aria-label={c.name}
                                        >
                                            <span class="w-full max-w-14 px-0.5 sm:px-0 [&>svg]:h-auto [&>svg]:w-full">
                                                <CaseDiagram setup={c.line.setup} stage="ll" size={56} only={[...GUIDES, ...LOOK_AT]} />
                                            </span>
                                            <span class="flex flex-col items-center gap-x-1 text-sm font-semibold text-fg sm:flex-row">
                                                {c.family}
                                                {#if c.relation}
                                                    <span class="text-xs font-normal text-fg-2">{c.relation}</span>
                                                {/if}
                                            </span>
                                        </Dialog.Trigger>
                                        <CaseDialog title={c.name} line={c.line} stage="ll" />
                                    </Dialog.Root>
                                {/if}
                            </td>
                        {/each}
                    </tr>
                {/each}
            </tbody>
        </table>
    </div>
</Section>

<Section title="怎麼背">
    <dl class="mb-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 leading-7">
        <dt class="font-semibold">倒轉</dt>
        <dd>從最後一步做回來，每一步方向相反。</dd>
        <dt class="font-semibold">反手</dt>
        <dd>順序一樣，每一步方向相反。</dd>
        <dt><span class="alg-tint text-sm font-semibold">黃底</span></dt>
        <dd>下層轉開又轉回來的小段，先練熟。</dd>
    </dl>

    <div class="space-y-4">
        {#each paired as family (family.label)}
            {@render cards(family.cases)}
        {/each}
        {@render cards(alone)}
    </div>
</Section>
