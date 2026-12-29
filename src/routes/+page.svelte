<script lang="ts">
    import Section from "$lib/components/section.svelte";
    import { navGroups, SITE_TITLE } from "$lib/nav";
    import { ArrowRight } from "lucide-svelte";

    const notation = [
        { symbol: "R L U D F B", meaning: "右、左、上、下、前、後面，順時針轉 90°（正對那一面看）" },
        { symbol: "R'", meaning: "加上 ' 代表逆時針" },
        { symbol: "U2", meaning: "轉 180°，順逆時針結果一樣" },
        { symbol: "r f l", meaning: "小寫：連同中間層一起轉兩層" },
        { symbol: "M", meaning: "左右之間的中間層，方向跟 L 一樣" },
        { symbol: "x y z", meaning: "整顆方塊轉向，方向分別跟 R、U、F 一樣；不算步數" },
        { symbol: "(R U R' U')", meaning: "括號只是分組方便記，照順序轉就好" },
    ];
</script>

<svelte:head>
    <meta
        name="description"
        content="給老婆小孩的魔術方塊公式筆記：每個公式都有圖解和可以一步一步播放的 3D 動畫。"
    />
</svelte:head>

<div class="mb-10">
    <h1 class="page-title">{SITE_TITLE}</h1>
    <p class="mt-3 leading-7 text-fg-2">
        本筆記一律以黃色為頂面、白色在底。
    </p>
</div>

{#each navGroups as group (group.title)}
    <Section title={group.title}>
        <div class="max-w-[43rem] overflow-hidden rounded-lg border border-divider">
            <table class="data-table w-full border-collapse text-left text-sm">
                <thead>
                    <tr>
                        {#if group.ordered}<th scope="col" class="w-px whitespace-nowrap px-4 py-2">順序</th>{/if}
                        <th scope="col" class="px-4 py-2">章節</th>
                        <th scope="col" class="whitespace-nowrap px-4 py-2 text-right">公式</th>
                    </tr>
                </thead>
                <tbody>
                    {#each group.items as item, i (item.title)}
                        <tr class="border-t border-divider">
                            {#if group.ordered}<td class="px-4 py-3 align-top tabular-nums text-fg-2">{i + 1}</td>{/if}
                            <td class="px-4 py-3">
                                {#if item.url}
                                    <a href={item.url} class="doc-link inline-flex min-h-6 items-center gap-1">
                                        {item.title}<ArrowRight class="size-3.5" aria-hidden="true" />
                                    </a>
                                {:else}
                                    <span class="font-medium text-fg-2">{item.title}</span>
                                    <span class="badge ml-1">未收錄</span>
                                {/if}
                                {#if item.summary}
                                    <span class="mt-0.5 block leading-6 text-fg-2">{item.summary}</span>
                                {/if}
                            </td>
                            <td class="px-4 py-3 text-right align-top tabular-nums text-fg-2">{item.extent ?? ""}</td>
                        </tr>
                    {/each}
                </tbody>
            </table>
        </div>
    </Section>
{/each}

<Section title="記號說明">
    <div class="overflow-hidden rounded-lg border border-divider">
        <table class="data-table w-full border-collapse text-left text-sm">
            <thead>
                <tr>
                    <th scope="col" class="px-4 py-2">記號</th>
                    <th scope="col" class="px-4 py-2">意思</th>
                </tr>
            </thead>
            <tbody>
                {#each notation as row}
                    <tr class="border-t border-divider">
                        <td class="whitespace-nowrap px-4 py-3 align-top">
                            <code class="inline-code font-sans text-sm font-medium [word-spacing:0.14em]">{row.symbol}</code>
                        </td>
                        <td class="px-4 py-3 leading-6 [text-wrap:pretty]">{row.meaning}</td>
                    </tr>
                {/each}
            </tbody>
        </table>
    </div>
</Section>
