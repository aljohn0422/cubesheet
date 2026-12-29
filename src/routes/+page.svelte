<script lang="ts">
    import { onMount } from "svelte";
    import { page } from "$app/state";
    import { ArrowRight, Bluetooth, Layers, Play, Timer } from "lucide-svelte";
    import StepCube from "./StepCube.svelte";
    import CaseDiagram from "$lib/components/cube/case-diagram.svelte";
    import CaseDialog from "$lib/components/cube/case-dialog.svelte";
    import AlgCube from "$lib/components/cube/alg-cube.svelte";
    import AlgText from "$lib/components/cube/alg-text.svelte";
    import { Playback } from "$lib/cube/playback.svelte";
    import { presentCase, stageStickers } from "$lib/case-presentation";
    import { pllSections } from "$lib/data/cfop-pll";
    import { ollSections } from "$lib/data/cfop-oll";
    import { f2lSections } from "$lib/data/cfop-f2l";
    import { isCase } from "$lib/data/util";
    import { sharedTimerStore } from "$lib/timer/shared";
    import { formatResult } from "$lib/timer/stats";
    import type { TimerStore } from "$lib/timer/store.svelte";

    const v = $derived(page.url.searchParams.get("v") ?? "a");
    let store = $state.raw<TimerStore>();
    onMount(async () => (store = (await sharedTimerStore()).store));
    const s = $derived(store?.stats);
    const steps = [
        { n: "十字", s: "底面白色十字", step: 1, u: "/333advanced/cross-trainer" },
        { n: "F2L", s: "前兩層", step: 2, x: 41, u: "/333cfop/f2l" },
        { n: "OLL", s: "頂面全黃", step: 3, x: 24, u: "/333cfop/oll" },
        { n: "PLL", s: "頂層歸位", step: 4, x: 21, u: "/333cfop/pll" },
    ];
    const more = [
        { n: "十字練習", s: "猜 F2L 在哪", u: "/333advanced/cross-trainer", step: 1 },
        { n: "十字 +1", s: "順接第一組", u: "/333advanced/cross-plus-one", step: 1.5 },
        { n: "進階 F2L", s: "Sune 系列", x: 5, u: "/333advanced/f2l", step: 2 },
        { n: "ZBLS", s: "最後一組 F2L", x: 302, u: "/333advanced/zbls", step: 2.5 },
        { n: "ZBLL", s: "頂層一次完成", x: 472, u: "/333advanced/zbll", step: 4 },
        { n: "盲解練習", s: "循環與記憶", u: "/333bld/practice", step: 4, setup: "x2 R U F' L2 D B R' U2 F" },
    ];
    const daily = pllSections[1].algorithms.filter(isCase)[0];
    const line = presentCase(daily).main;
    const playback = new Playback();

    const sets = [
        { n: "F2L", sections: f2lSections, corner: true },
        { n: "OLL", sections: ollSections },
        { n: "PLL", sections: pllSections },
    ];
    let set = $state(2);
    let dialog = $state<CaseDialog>();
</script>

{#snippet tool(Icon: typeof Timer, n: string, sub: string, u: string)}
    <a href={u} class="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-soft">
        <Icon class="size-6 shrink-0 text-fg" aria-hidden="true" />
        <span class="min-w-0 flex-1 text-base font-semibold text-fg">{n}</span>
        <span class="text-sm tabular-nums text-fg-2">{sub}</span>
    </a>
{/snippet}

{#snippet directory()}
    <div class="ruled-frame">
        <div class="ruled-grid grid grid-cols-2 md:grid-cols-3">
            {#each more as m (m.n)}
                <a href={m.u} class="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-soft md:px-4">
                    <StepCube step={m.step} setup={m.setup} class="size-12 md:size-14" />
                    <span class="min-w-0">
                        <span class="flex flex-wrap items-baseline gap-x-2 text-base font-semibold leading-6 text-fg">{m.n}{#if m.x}<span class="text-xs font-normal tabular-nums text-fg-2">{m.x}</span>{/if}</span>
                        <span class="block text-xs leading-5 text-fg-2">{m.s}</span>
                    </span>
                </a>
            {/each}
        </div>
    </div>
{/snippet}

{#if v === "a"}
    <h1 class="sr-only">給老婆小孩的魔術方塊筆記</h1>
    <h2 class="page-title">一顆方塊，四步轉完</h2>
    <ol class="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
        {#each steps as st, i (st.n)}
            <li>
                <svelte:element this={st.u ? "a" : "div"} href={st.u} class="group flex flex-col items-center text-center">
                    <StepCube step={st.step} class="w-[8.5rem] transition-transform group-hover:-translate-y-0.5 md:w-full md:max-w-[11rem]" />
                    <span class="mt-3 text-xl font-semibold leading-7 {st.u ? 'text-brand-text' : 'text-fg'}">{st.n}</span>
                    <span class="text-sm text-fg-2">{st.s}{#if st.x}<span class="tabular-nums">・{st.x}</span>{/if}</span>
                </svelte:element>
            </li>
        {/each}
    </ol>
    <h2 class="mb-3 mt-12 text-base font-semibold">再往前走</h2>
    {@render directory()}
    <h2 class="mb-3 mt-10 text-base font-semibold">拿起方塊</h2>
    <div class="ruled-frame"><div class="ruled-grid grid md:grid-cols-2">
        {@render tool(Timer, "計時器", s?.ao5 ? `ao5 ${formatResult(s.ao5)}` : "", "/timer")}
        {@render tool(Bluetooth, "智能魔方", "藍牙連線", "/smart-cube")}
    </div></div>
{:else if v === "b"}
    <h1 class="sr-only">給老婆小孩的魔術方塊筆記</h1>
    <div class="grid gap-10 md:grid-cols-[minmax(0,1fr)_20rem] md:gap-14">
        <section>
            <h2 class="text-sm font-medium text-fg-2">今天的公式</h2>
            <div class="mx-auto max-w-[17rem] md:max-w-[21rem]"><AlgCube {playback} setup={line.setup} alg={line.alg} stickers={stageStickers("ll")} /></div>
            <div class="mt-2 flex items-center gap-4">
                <div class="min-w-0 flex-1">
                    <p class="text-2xl font-semibold leading-8">T <span class="text-sm font-normal text-fg-2">PLL</span></p>
                    <p class="mt-1 text-balance text-lg leading-8"><AlgText alg={line.alg} /></p>
                </div>
                <button class="icon-button-brand size-14" aria-label="播放" onclick={() => playback.toggle?.()}><Play class="size-5" /></button>
            </div>
        </section>
        <section class="max-md:order-first">
            <h2 class="text-sm font-medium text-fg-2">計時器</h2>
            <dl class="mt-3 grid grid-cols-3 gap-2 tabular-nums">
                {#each [["單次", s?.last, s?.best], ["ao5", s?.ao5, s?.bestAo5?.average], ["ao12", s?.ao12, s?.bestAo12?.average]] as [n, now, best]}
                    <div><dt class="text-xs text-fg-2">{n}</dt><dd class="text-2xl font-semibold leading-9">{formatResult((now ?? null) as number)}</dd><dd class="text-xs text-fg-2">最佳 {formatResult((best ?? null) as number)}</dd></div>
                {/each}
            </dl>
            <a href="/timer" class="button-brand mt-4 w-full"><Timer class="size-4" />開始計時</a>
            <h2 class="mt-10 text-sm font-medium text-fg-2 max-md:hidden">記憶卡</h2>
            <div class="mt-2 divide-y divide-divider border-y border-divider max-md:hidden">
                {#each [["四大天王", 4], ["ZBLL T 第一組", 12], ["老是忘記的", 7]] as [n, x]}
                    <span class="flex min-h-12 items-center gap-3"><Layers class="size-4 text-fg-2" /><span class="flex-1 text-base font-medium">{n}</span><span class="text-sm tabular-nums text-fg-2">{x}</span><ArrowRight class="size-4 text-fg-2" /></span>
                {/each}
            </div>
        </section>
    </div>
    <div class="mt-14 border-t border-divider pt-6">
        <h2 class="mb-3 text-sm font-medium text-fg-2">三階 CFOP</h2>
        <div class="grid grid-cols-3 gap-3">
            {#each steps.slice(1) as st (st.n)}
                <a href={st.u} class="flex items-center gap-3 rounded-xl border border-divider px-3 py-3 hover:bg-soft max-md:flex-col max-md:gap-1 md:px-4"><StepCube step={st.step} class="size-14" /><span class="text-base font-semibold">{st.n}</span></a>
            {/each}
        </div>
    </div>
{:else}
    <h1 class="sr-only">給老婆小孩的魔術方塊筆記</h1>
    <h2 class="page-title">看圖找公式</h2>
    <div class="tab-row mt-4" role="group" aria-label="公式">
        {#each sets as t, i (t.n)}
            <button class="tab text-base" aria-pressed={set === i} onclick={() => (set = i)}>{t.n}</button>
        {/each}
        <a class="tab text-base" href="/333advanced/zbls">ZBLS</a><a class="tab text-base" href="/333advanced/zbll">ZBLL</a>
    </div>
    <div class="mt-6 grid gap-7">
        {#each sets[set].sections as sec (sec.header)}
            <section>
                <h3 class="mb-2 text-sm font-medium text-fg-2">{sec.header}</h3>
                <div class="grid grid-cols-4 gap-x-2 gap-y-3 md:grid-cols-8">
                    {#each sec.algorithms.filter(isCase) as c (c.name)}
                        {@const l = presentCase(c).main}
                        <button class="flex flex-col items-center gap-1 rounded-xl py-2 transition-colors hover:bg-soft [&>svg]:size-[4.25rem] md:[&>svg]:size-20" onclick={() => dialog?.show({ title: c.name, line: l })}>
                            <CaseDiagram setup={l.setup} stage={sec.stage} arrow={c.arrow} size={76} />
                            <span class="text-sm font-semibold">{c.name.replace(/^(OLL|F2L) ?/, "")}</span>
                        </button>
                    {/each}
                </div>
            </section>
        {/each}
    </div>
    <CaseDialog bind:this={dialog} stage="ll" />
{/if}
