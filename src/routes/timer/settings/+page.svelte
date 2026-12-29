<script lang="ts">
    import { onMount } from "svelte";
    import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown } from "lucide-svelte";
    import BarColour from "$lib/components/timer/bar-colour.svelte";
    import TimerFonts from "$lib/components/timer/timer-fonts.svelte";
    import { sharedTimerStore } from "$lib/timer/shared";
    import type { TimerStore } from "$lib/timer/store.svelte";
    import { DEFAULT_SWIPES, SWIPE_ACTIONS, type Swipe, type SwipeAction } from "$lib/timer/swipe";
    import "$lib/timer/theme.css";
    import { timerTheme } from "$lib/timer/theme.svelte";

    const WAYS: { way: Swipe; name: string; icon: typeof ArrowUp }[] = [
        { way: "right", name: "右滑", icon: ArrowRight },
        { way: "left", name: "左滑", icon: ArrowLeft },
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

    let store = $state<TimerStore>();
    const theme = timerTheme(() => store);
    const swipes = $derived(store?.prefs.swipes ?? DEFAULT_SWIPES);

    onMount(() => {
        sharedTimerStore().then((opened) => (store = opened.store));
    });
</script>

<TimerFonts />
<BarColour dark={theme.dark} />

<div class="settings timer-theme" data-theme={theme.name}>
    <header class="top">
        <a href="/timer" class="tool-button back" aria-label="回計時器"><ArrowLeft class="size-5" aria-hidden="true" /></a>
        <h1>設定</h1>
    </header>

    <section aria-labelledby="swipes-title">
        <h2 id="swipes-title" class="muted">手勢</h2>
        <ul>
            {#each WAYS as { way, name, icon: Icon } (way)}
                <li>
                    <label>
                        <Icon class="size-5" aria-hidden="true" />
                        <span class="name">{name}</span>
                        <span class="choice">
                            <select value={swipes[way]} disabled={!store} onchange={(e) => store?.setSwipe(way, e.currentTarget.value as SwipeAction)}>
                                {#each SWIPE_ACTIONS as action (action)}
                                    <option value={action}>{ACTION_NAMES[action]}</option>
                                {/each}
                            </select>
                            <ChevronDown class="size-4" aria-hidden="true" />
                        </span>
                    </label>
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
        font: 600 16px/1.5 var(--ui);
    }

    section {
        max-width: 480px;
        margin: 24px auto 0;
    }

    h2 {
        margin: 0 0 4px;
        font: 500 13px/20px var(--ui);
    }

    ul {
        margin: 0;
        padding: 0;
        list-style: none;
    }

    li {
        border-bottom: 1px solid var(--line);
    }

    label {
        display: flex;
        min-height: 56px;
        align-items: center;
        gap: 12px;
    }

    .name {
        flex: 1;
        font: 500 16px/1.5 var(--ui);
    }

    .choice {
        position: relative;
        display: flex;
        align-items: center;
        color: var(--muted);
    }

    .choice :global(svg) {
        position: absolute;
        right: 0;
        pointer-events: none;
    }

    select {
        min-width: 112px;
        height: 44px;
        padding: 0 24px 0 12px;
        border: 0;
        border-radius: 8px;
        appearance: none;
        background: transparent;
        color: var(--ink);
        font: 500 16px/1.5 var(--ui);
        text-align: right;
        text-align-last: right;
        cursor: pointer;
    }

    option {
        background: var(--panel);
        color: var(--ink);
    }
</style>
