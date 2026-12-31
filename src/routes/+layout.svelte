<script lang="ts">
    import "../app.css";
    import { afterNavigate } from "$app/navigation";
    import { page } from "$app/state";
    import { onMount, tick } from "svelte";
    import { ChevronRight, PanelLeft } from "lucide-svelte";
    import CardSheet from "$lib/components/cards/card-sheet.svelte";
    import Logo from "$lib/components/doc/logo.svelte";
    import Outline from "$lib/components/doc/outline.svelte";
    import { collectOutline, outline, trackOutline } from "$lib/components/doc/outline-state.svelte";
    import { pageBar } from "$lib/components/doc/page-bar.svelte";
    import Pager from "$lib/components/doc/pager.svelte";
    import SiteIndex from "$lib/components/site-index.svelte";
    import * as Sheet from "$lib/components/ui/sheet/index.js";
    import { picking } from "$lib/cards/picking.svelte";
    import { findNav, SITE_TITLE } from "$lib/nav";
    import { textEdits } from "$lib/text-edits/store.svelte";

    let { children } = $props();

    const current = $derived(findNav(page.url.pathname));
    const home = $derived(page.url.pathname === "/");
    const wide = $derived(home || current?.item.wide === true);
    const fullscreen = $derived(current?.item.fullscreen === true);
    const documentTitle = $derived(
        current
            ? `${current.item.title} · ${current.group.title} · ${SITE_TITLE}`
            : SITE_TITLE,
    );

    const makeRoom = $derived(picking.on && picking.beside);

    let indexOpen = $state(false);
    let outlineOpen = $state(false);
    let outlineBox = $state<HTMLElement>();
    const outlineCount = $derived(outline.entries.length);

    afterNavigate(() => {
        outlineOpen = false;
        tick().then(collectOutline);
    });

    onMount(() => textEdits.prepare());

    $effect(() => trackOutline());

    $effect(() => {
        if (!outlineOpen) return;
        const close = (event: Event) => {
            if (event instanceof KeyboardEvent ? event.key === "Escape" : !outlineBox?.contains(event.target as Node))
                outlineOpen = false;
        };
        window.addEventListener("pointerdown", close);
        window.addEventListener("keydown", close);
        return () => {
            window.removeEventListener("pointerdown", close);
            window.removeEventListener("keydown", close);
        };
    });
</script>

<svelte:head>
    <title>{documentTitle}</title>
</svelte:head>

{#if fullscreen}
    {@render children?.()}
{:else}
<div class="[--sidebar:max(17rem,calc((100vw-90rem)/2+17rem))]">
    <a
        href="#main"
        class="sr-only z-50 rounded-full bg-brand px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
        >跳到主要內容</a
    >

    <header class="sticky top-0 z-30 flex h-nav bg-white print:hidden max-lg:border-b lg:bg-transparent">
        <a
            href="/"
            class="flex h-full items-center gap-2.5 px-6 text-[0.9375rem] font-semibold text-fg lg:w-[var(--sidebar)] lg:shrink-0 lg:pl-[calc(var(--sidebar)-17rem+2rem)]"
        >
            <Logo />
            <span class="truncate">{SITE_TITLE}</span>
        </a>
        <div class="hidden min-w-0 flex-1 border-b bg-white lg:block">
            {#if pageBar.tabs}
                <div class="mx-auto flex h-full max-w-[66rem] items-end px-8 xl:px-12">
                    {@render pageBar.tabs()}
                </div>
            {/if}
        </div>
    </header>

    <aside
        class="fixed inset-y-0 left-0 z-20 hidden w-[var(--sidebar)] overflow-y-auto bg-soft pb-12 pl-[calc(var(--sidebar)-17rem+2rem)] pr-8 pt-[calc(4rem+1rem)] lg:block print:hidden"
    >
        <SiteIndex />
    </aside>

    <div
        bind:this={outlineBox}
        class="sticky top-nav z-20 border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85 xl:hidden lg:ml-[var(--sidebar)] print:hidden {outlineCount > 1 && !wide ? '' : 'lg:hidden'}"
    >
        <div class="flex h-12 items-center justify-between gap-2 px-6 md:px-8">
            <Sheet.Root bind:open={indexOpen}>
                <Sheet.Trigger class="-ml-2 inline-flex min-h-11 shrink-0 items-center gap-2 px-2 text-sm font-medium text-fg-2 hover:text-fg lg:invisible">
                    <PanelLeft class="size-4" aria-hidden="true" />
                    <span class={pageBar.tabs ? "sr-only" : ""}>選單</span>
                </Sheet.Trigger>
                <Sheet.Content side="left" class="w-[min(20rem,85vw)] overflow-y-auto rounded-none border-0 bg-soft px-6 pt-16">
                    <Sheet.Title class="sr-only">目錄</Sheet.Title>
                    <SiteIndex onnavigate={() => (indexOpen = false)} />
                </Sheet.Content>
            </Sheet.Root>

            {#if pageBar.tabs}
                {@render pageBar.tabs()}
            {:else if outlineCount > 1}
                <button
                    type="button"
                    class="-mr-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm font-medium text-fg-2 hover:text-fg"
                    aria-expanded={outlineOpen}
                    aria-controls="local-outline"
                    onclick={() => (outlineOpen = !outlineOpen)}
                >
                    本頁目錄
                    <ChevronRight
                        class="size-4 transition-transform duration-200 motion-reduce:transition-none {outlineOpen ? 'rotate-90' : ''}"
                        aria-hidden="true"
                    />
                </button>
            {/if}
        </div>
        <div
            id="local-outline"
            class="absolute inset-x-6 top-full mt-2 max-h-[60dvh] overflow-y-auto rounded-xl border bg-white px-4 py-3 shadow-float md:inset-x-8 {outlineOpen ? '' : 'hidden'}"
        >
            <Outline compact onnavigate={() => (outlineOpen = false)} />
        </div>
    </div>

    <div class="lg:pl-[var(--sidebar)] {makeRoom ? 'pr-80' : ''}">
        <div class="mx-auto flex max-w-[73rem] justify-center gap-12 px-6 pb-24 pt-8 md:px-8 lg:pt-12 xl:px-12">
            <main id="main" class="min-w-0 flex-1 {wide ? 'max-w-[60rem]' : 'max-w-[43rem]'}">
                {#if current && !page.error}
                    {#snippet extent()}
                        {#if current.item.extent !== undefined}
                            <span class="badge ml-1 align-middle tracking-normal">收錄 {current.item.extent} 個</span>
                        {/if}
                    {/snippet}
                    <div class="mb-10">
                        <h1 class="page-title">
                            <span>{current.item.title}</span>
                            {#if !current.item.summary}
                                {@render extent()}
                            {/if}
                        </h1>
                        {#if current.item.lede}
                            <p class="mt-2 text-sm text-fg-2">{current.item.lede}</p>
                        {:else if current.item.summary}
                        <p class="mt-3 text-fg-2">
                            <span>{current.item.summary}</span>
                            {@render extent()}
                        </p>
                        {/if}
                    </div>
                {/if}
                {@render children?.()}
                {#if !home}
                    <Pager />
                {/if}
                {#if current?.item.cards}
                    <CardSheet />
                {/if}
            </main>

            <aside class="hidden w-aside shrink-0 print:hidden {wide || makeRoom ? '' : 'xl:block'}">
                <div class="sticky top-[calc(4rem+3rem)] max-h-[calc(100dvh-8rem)] overflow-y-auto">
                    <Outline />
                </div>
            </aside>
        </div>
    </div>
</div>
{/if}

{#if textEdits.on}
    {#await import("$lib/components/text-edits/text-tool.svelte") then { default: TextTool }}
        <TextTool />
    {/await}
{/if}
