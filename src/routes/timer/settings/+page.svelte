<script lang="ts">
    import { onMount } from "svelte";
    import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Minus, Plus } from "lucide-svelte";
    import BarColour from "$lib/components/timer/bar-colour.svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import TimerFonts from "$lib/components/timer/timer-fonts.svelte";
    import { FONTS, SIZES, type Font } from "$lib/timer/prefs";
    import { sharedTimerStore } from "$lib/timer/shared";
    import type { TimerStore } from "$lib/timer/store.svelte";
    import { DEFAULT_SWIPES, SWIPE_ACTIONS, type Swipe, type SwipeAction } from "$lib/timer/swipe";
    import "$lib/timer/theme.css";
    import { timerTheme } from "$lib/timer/theme.svelte";

    const WAYS: { way: Swipe; name: string; icon: typeof ArrowUp }[] = [
        { way: "left", name: "左滑", icon: ArrowLeft },
        { way: "right", name: "右滑", icon: ArrowRight },
        { way: "up", name: "上滑", icon: ArrowUp },
        { way: "down", name: "下滑", icon: ArrowDown },
    ];
    const ACTION_NAMES: Record<SwipeAction, string> = {
        none: "無",
        scramble: "換打亂",
        delete: "刪除",
        results: "成績",
        "+2": "+2",
        DNF: "DNF",
    };

    const FONT_NAMES: Record<Font, string> = { martian: "Martian Mono", google: "Google Sans Code" };

    let store = $state<TimerStore>();
    const theme = timerTheme(() => store);
    const swipes = $derived(store?.prefs.swipes ?? DEFAULT_SWIPES);

    onMount(() => {
        sharedTimerStore().then((opened) => (store = opened.store));
    });
</script>

{#snippet stepper(name: string, key: "scrambleSize" | "timeSize")}
    {@const at = SIZES.indexOf(theme[key])}
    <div class="row">
        <span>{name}</span>
        <div class="stepper" role="group" aria-label={name}>
            <button type="button" class="tool-button" aria-label="縮小" disabled={!store || at === 0} onclick={() => store?.setPrefs({ [key]: SIZES[at - 1] })}><Minus class="size-5" aria-hidden="true" /></button>
            <span class="size" aria-live="polite">{SIZES[at]}%</span>
            <button type="button" class="tool-button" aria-label="放大" disabled={!store || at === SIZES.length - 1} onclick={() => store?.setPrefs({ [key]: SIZES[at + 1] })}><Plus class="size-5" aria-hidden="true" /></button>
        </div>
    </div>
{/snippet}

<TimerFonts />
<BarColour dark={theme.dark} />

<div class="settings timer-theme" data-theme={theme.name} data-font={theme.font}>
    <header class="top">
        <a href="/timer" class="tool-button back" aria-label="回計時器"><ArrowLeft class="size-5" aria-hidden="true" /></a>
        <h1>設定</h1>
    </header>

    <section aria-labelledby="solve-title">
        <h2 id="solve-title" class="muted">計時</h2>
        <label class="switch">
            <span>觀察 15 秒</span>
            <input type="checkbox" role="switch" checked={store?.prefs.inspection} disabled={!store} onchange={(e) => store?.setPrefs({ inspection: e.currentTarget.checked })} />
        </label>
        <label class="switch">
            <span>解題時隱藏時間</span>
            <input type="checkbox" role="switch" checked={store?.prefs.hideTime} disabled={!store} onchange={(e) => store?.setPrefs({ hideTime: e.currentTarget.checked })} />
        </label>
    </section>

    <section aria-labelledby="text-title">
        <h2 id="text-title" class="muted">文字</h2>
        {@render stepper("打亂字級", "scrambleSize")}
        {@render stepper("時間字級", "timeSize")}
        <div class="row">
            <label for="font">數字字型</label>
            <span class="pick">
                <select id="font" value={theme.font} disabled={!store} onchange={(e) => store?.setPrefs({ font: e.currentTarget.value as Font })}>
                    {#each FONTS as font (font)}<option value={font}>{FONT_NAMES[font]}</option>{/each}
                </select>
                <ChevronDown class="size-4" aria-hidden="true" />
            </span>
        </div>
        <div class="sample" aria-hidden="true" style:--scramble-scale={theme.scrambleSize / 100} style:--digits-scale={theme.timeSize / 100}>
            <p class="sample-scramble">R2 U' F2 D B2</p>
            <p class="sample-time"><BigTime text="10.23" /></p>
        </div>
    </section>

    <section class="swipes" aria-labelledby="swipes-title">
        <h2 id="swipes-title" class="muted">手勢</h2>
        <ul>
            {#each WAYS as { way, name, icon: Icon } (way)}
                <li>
                    <Icon class="size-5" aria-hidden="true" />
                    <select aria-label={name} value={swipes[way]} disabled={!store} onchange={(e) => store?.setSwipe(way, e.currentTarget.value as SwipeAction)}>
                        {#each SWIPE_ACTIONS as action (action)}
                            <option value={action}>{ACTION_NAMES[action]}</option>
                        {/each}
                    </select>
                    <ChevronDown class="size-4" aria-hidden="true" />
                </li>
            {/each}
        </ul>
    </section>
</div>

<style>
    .settings {
        min-height: 100dvh;
        padding: clamp(16px, 3vw, 32px) clamp(20px, 4vw, 48px) 96px;
    }

    .top {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: -12px;
    }

    .back {
        color: var(--ink);
    }

    h1 {
        margin: 0;
        font: 600 1rem/1.5 var(--ui);
    }

    section {
        max-width: 360px;
        margin: 8px auto 0;
    }

    section + section {
        margin-top: 32px;
    }

    @media not (any-pointer: coarse) {
        .swipes {
            display: none;
        }
    }

    .switch,
    .row {
        display: flex;
        height: 48px;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid var(--line);
        font: 500 1rem/1.5 var(--ui);
    }

    .switch {
        cursor: pointer;
    }

    .stepper {
        display: flex;
        align-items: center;
        margin-right: -12px;
    }

    .stepper button {
        color: var(--ink);
    }

    .stepper button:disabled {
        opacity: 0.3;
    }

    .size {
        width: 3rem;
        text-align: center;
        font-variant-numeric: tabular-nums;
    }

    .pick {
        position: relative;
        display: flex;
        align-items: center;
    }

    .pick select {
        padding: 0 24px 0 0;
        text-align: right;
        text-align-last: right;
    }

    .pick :global(svg) {
        position: absolute;
        right: 0;
        color: var(--muted);
        pointer-events: none;
    }

    .sample {
        margin-top: 20px;
        text-align: center;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }

    .sample p {
        margin: 0;
    }

    .sample-scramble {
        font: 500 calc(clamp(17px, 5.1vw, 20px) * var(--scramble-scale)) / 1.55 var(--mono);
        letter-spacing: calc(-0.04em * var(--tight));
        word-spacing: 0.05em;
    }

    .sample-time {
        margin-top: 8px;
        font: 500 calc(clamp(44px, 14vw, 56px) * var(--digits-scale)) / 1.2 var(--mono);
        letter-spacing: calc(-0.06em * var(--tight));
    }

    input {
        position: relative;
        width: 44px;
        height: 26px;
        flex: none;
        margin: 0;
        appearance: none;
        border: 0;
        border-radius: 13px;
        background: var(--mark);
        cursor: pointer;
        transition: background 0.15s;
    }

    input::before {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: var(--bg);
        transition: translate 0.15s;
    }

    input:checked {
        background: var(--ink);
    }

    input:checked::before {
        translate: 18px 0;
    }

    input:focus-visible {
        outline: 2px solid var(--focus);
        outline-offset: 2px;
    }

    @media (prefers-reduced-motion: reduce) {
        input,
        input::before {
            transition: none;
        }
    }

    h2 {
        margin: 0;
        font: 500 0.8125rem/1.25rem var(--ui);
    }

    ul {
        display: grid;
        grid-template-columns: 1fr 1fr;
        column-gap: 24px;
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        position: relative;
        display: flex;
        align-items: center;
        border-bottom: 1px solid var(--line);
    }

    li :global(svg) {
        position: absolute;
        left: 0;
        color: var(--muted);
        pointer-events: none;
    }

    li :global(svg:last-child) {
        right: 0;
        left: auto;
    }

    select {
        width: 100%;
        height: 44px;
        padding: 0 20px 0 32px;
        border: 0;
        appearance: none;
        background: transparent;
        color: var(--ink);
        font: 500 max(16px, 1rem) / 1.5 var(--ui);
        cursor: pointer;
    }

    option {
        background: var(--panel);
        color: var(--ink);
    }
</style>
