<script lang="ts">
    import { onMount } from "svelte";
    import { Bluetooth, Timer } from "lucide-svelte";
    import ProgressCube from "$lib/components/cube/progress-cube.svelte";
    import { navGroups } from "$lib/nav";
    import { localPrefs } from "$lib/timer/prefs";

    const [steps, ...groups] = navGroups;
    const further = groups.flatMap((group) => group.items.filter((item) => item.cube));
    const tools = groups.flatMap((group) => group.items.filter((item) => !item.cube));

    let ao5 = $state("");

    async function readAo5() {
        const [{ sharedTimerStore }, { formatResult }] = await Promise.all([import("$lib/timer/shared"), import("$lib/timer/stats")]);
        const { store } = await sharedTimerStore();
        if (store.stats.ao5 !== null) ao5 = `ao5 ${formatResult(store.stats.ao5)}`;
    }

    onMount(() => {
        if (localPrefs.read().sessionId) readAo5().catch(() => {});
    });
</script>

<svelte:head>
    <meta
        name="description"
        content="給老婆小孩的魔術方塊公式筆記：每個公式都有圖解和可以一步一步播放的 3D 動畫。"
    />
</svelte:head>

<h1 class="page-title">一顆方塊，四步轉完</h1>
<ol class="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
    {#each steps.items as step (step.title)}
        <li>
            <a
                href={step.url ?? step.leadsTo}
                class="-my-2 flex flex-col items-center rounded-xl py-2 text-center transition-colors hover:bg-soft active:bg-mute"
            >
                {#if step.cube}
                    <ProgressCube {...step.cube} class="w-[8.5rem] md:w-full md:max-w-[11rem]" />
                {/if}
                <span class="mt-3 text-xl font-semibold leading-7 text-brand-text">{step.title}</span>
                <span class="text-sm tabular-nums text-fg-2">{step.note}{step.extent ? `・${step.extent}` : ""}</span>
            </a>
        </li>
    {/each}
</ol>

<h2 class="mb-3 mt-12 text-base font-semibold">再往前走</h2>
<div class="ruled-frame">
    <ul class="ruled-grid grid grid-cols-2 md:grid-cols-3">
        {#each further as chapter (chapter.url)}
            <li class="grid">
                <a
                    href={chapter.url}
                    class="flex items-center gap-3 px-3 py-3 transition-colors max-[359px]:gap-2 max-[359px]:px-2 hover:bg-soft focus-visible:-outline-offset-2 active:bg-mute md:px-4"
                >
                    {#if chapter.cube}
                        <ProgressCube {...chapter.cube} class="size-12 max-[359px]:size-9 md:size-14" />
                    {/if}
                    <span class="min-w-0">
                        <span class="flex flex-wrap items-baseline gap-x-2 text-base font-semibold leading-6">
                            {chapter.title}
                            {#if chapter.extent}
                                <span class="text-xs font-normal tabular-nums text-fg-2">{chapter.extent}</span>
                            {/if}
                        </span>
                        <span class="block text-xs leading-5 text-fg-2">{chapter.note}</span>
                    </span>
                </a>
            </li>
        {/each}
    </ul>
</div>

<h2 class="mb-3 mt-10 text-base font-semibold">拿起方塊</h2>
<div class="ruled-frame">
    <ul class="ruled-grid grid md:grid-cols-2">
        {#each tools as tool (tool.url)}
            {@const Icon = tool.url === "/timer" ? Timer : Bluetooth}
            <li class="grid">
                <a
                    href={tool.url}
                    class="flex min-h-14 items-center gap-4 px-4 transition-colors hover:bg-soft focus-visible:-outline-offset-2 active:bg-mute"
                >
                    <Icon class="size-6 shrink-0" aria-hidden="true" />
                    <span class="flex-1 text-base font-semibold">{tool.title}</span>
                    <span class="text-sm tabular-nums text-fg-2">{tool.url === "/timer" ? ao5 : tool.note}</span>
                </a>
            </li>
        {/each}
    </ul>
</div>
