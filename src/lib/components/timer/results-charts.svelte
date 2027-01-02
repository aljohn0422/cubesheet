<script lang="ts">
    import { untrack } from "svelte";
    import BigTime from "$lib/components/timer/big-time.svelte";
    import {
        AVERAGE_SIZES,
        averageOf,
        axisLabel,
        clockLabel,
        dateLabel,
        deviation,
        goals,
        histogram,
        isTime,
        mean,
        periodLabel,
        periods,
        shareUnder,
        shortDate,
        signedSeconds,
        ticks,
        warmUp,
        WARM_GROUP,
        type AverageSize,
        type Row,
        type Unit,
    } from "$lib/timer/history";
    import { RANGES, type Range } from "$lib/timer/place";
    import { dotPath, linePath, scrubber, type Pick } from "$lib/timer/plot";
    import { formatMs, formatResult, formatSolve } from "$lib/timer/stats";

    let {
        rows,
        onopen,
        onopenperiod,
        range = $bindable(),
        size = $bindable(),
        goal = $bindable(),
        solve = $bindable(),
    }: {
        rows: Row[];
        onopen: (id: string) => void;
        onopenperiod: (id: string) => void;
        range: Range;
        size: AverageSize;
        goal: number | null;
        solve: string | null;
    } = $props();

    const OPEN_PERIOD: Record<Unit, string> = { day: "看這天", week: "看這週", month: "看這月" };
    const UNIT_TITLE: Record<Unit, string> = { day: "每天", week: "每週", month: "每月" };
    const PERIOD = { top: 22, base: 120, foot: 200, bar: 48, height: 222 };
    const HIST = { base: 200, tall: 170, height: 222 };

    const from = $derived(range === "all" ? 0 : Math.max(0, rows.length - range));
    let solvePick = $state.raw<Pick>(untrack(startPick));
    let periodPick = $state.raw<Pick>(null);
    let sharePick = $state.raw<Pick>(null);

    function startPick(): Pick {
        const index = rows.findIndex((r) => r.solve.id === solve) - from;
        return index >= 0 ? { index, pinned: true } : null;
    }

    function clear() {
        solve = null;
        solvePick = null;
        periodPick = null;
        sharePick = null;
    }

    function choose(kind: "solve" | "period" | "share", pick: Pick) {
        clear();
        if (kind === "solve") solvePick = pick;
        else if (kind === "period") periodPick = pick;
        else sharePick = pick;
    }

    function setRange(next: Range) {
        range = next;
        clear();
    }

    let trendWidth = $state(350);
    let periodWidth = $state(350);
    let histWidth = $state(350);
    let shareWidth = $state(350);
    let warmWidth = $state(350);

    const list = $derived(rows.slice(from));
    const times = $derived(list.map((r) => r.result).filter(isTime));
    const averages = $derived(list.map((r) => averageOf(r, size)));
    const last = $derived(averages[averages.length - 1] ?? null);

    const roomy = $derived(trendWidth >= 600);
    const lineWidth = $derived(roomy ? 2.5 : 2);

    const inPeriods = $derived(periods(rows, from, Math.floor((periodWidth - 32) / 3)));
    const means = $derived(inPeriods.list.map((p) => p.mean).filter(isTime));

    const trendScale = $derived.by(() => {
        const shown = [...times, ...averages.filter(isTime)];
        const low = shown.length ? shown.reduce((a, b) => Math.min(a, b)) : 0;
        const high = shown.length ? shown.reduce((a, b) => Math.max(a, b)) : 1000;
        const bottom = low - Math.max(500, (high - low) * 0.16);
        const top = high + Math.max(300, (high - low) * 0.06);
        return { bottom, top, ticks: ticks(Math.max(0, bottom), top, list.length < 12 ? 3 : 5) };
    });
    const periodScale = $derived.by(() => {
        const low = means.length ? Math.min(...means) : 0;
        const high = means.length ? Math.max(...means) : 1000;
        const air = Math.max(300, (high - low) * 0.12);
        return { bottom: low - air, top: high + air, ticks: means.length ? ticks(Math.max(0, low - air), high + air, 3) : [] };
    });
    const gutter = $derived.by(() => {
        const longest = Math.max(...[...trendScale.ticks, ...periodScale.ticks].map((t) => axisLabel(t).length), 2);
        return longest > 2 ? 20 + longest * 7 : 32;
    });

    const trend = $derived.by(() => {
        const height = roomy ? 300 : 250;
        const top = 24;
        const base = height - 26;
        const end = trendWidth - gutter;
        const span = end - 7;
        const x = (i: number) => (list.length > 1 ? 3 + (i / (list.length - 1)) * span : end / 2);
        const y = (v: number) => base - ((v - trendScale.bottom) / (trendScale.top - trendScale.bottom)) * (base - top);
        let best = -1;
        list.forEach((r, i) => {
            if (isTime(r.result) && (best < 0 || r.result < (list[best].result as number))) best = i;
        });
        const marks = roomy ? 6 : 3;
        const dates: { x: number; anchor: "start" | "middle" | "end"; text: string }[] = [];
        for (let k = 0; k < marks && list.length > 1; k++) {
            const i = Math.round((k / (marks - 1)) * (list.length - 1));
            const text = shortDate(list[i].solve.createdAt);
            const anchor = k === 0 ? "start" : k === marks - 1 ? "end" : "middle";
            if (dates.at(-1)?.text === text) continue;
            dates.push({ x: anchor === "start" ? 0 : anchor === "end" ? end : x(i), anchor, text });
        }
        const bestX = best < 0 ? 0 : x(best);
        return {
            height,
            top,
            base,
            end,
            x,
            y,
            dates,
            find: (fraction: number) => {
                const i = list.length > 1 ? Math.round(((fraction * trendWidth - 3) / span) * (list.length - 1)) : 0;
                return Math.max(0, Math.min(list.length - 1, i));
            },
            dots: dotPath(list.flatMap((r, i) => (isTime(r.result) ? [{ x: x(i), y: y(r.result) }] : []))),
            dotSize: list.length > 120 ? (roomy ? 4.4 : 3.2) : roomy ? 6 : 5,
            misses: list.flatMap((r, i) => (isTime(r.result) ? [] : [x(i)])),
            line: linePath(averages.map((a, i) => (isTime(a) ? { x: x(i), y: y(a) } : null))),
            best:
                best < 0
                    ? null
                    : {
                          x: bestX,
                          y: y(list[best].result as number),
                          text: formatSolve(list[best].solve),
                          anchor: bestX > end - 40 ? "end" : bestX < 40 ? "start" : "middle",
                          textX: bestX > end - 40 ? end : bestX < 40 ? 0 : bestX,
                      },
        };
    });

    const solveAt = $derived(solvePick && solvePick.index < list.length ? solvePick.index : null);
    const hero = $derived.by(() => {
        if (solveAt !== null) {
            const row = list[solveAt];
            return {
                label: `#${row.number} · ${dateLabel(row.solve.createdAt)}`,
                number: formatSolve(row.solve),
            };
        }
        const latest = list[list.length - 1];
        if (last === null) return { label: `#${latest.number}`, number: formatSolve(latest.solve) };
        return { label: `目前 ao${size}`, number: formatResult(last) };
    });

    const facts = $derived.by(() => {
        const spread = deviation(times);
        return [
            { label: "#", value: String(list.length) },
            { label: "平均", value: formatResult(mean(times)) },
            { label: "標準差", value: spread === null ? "—" : (spread / 1000).toFixed(2) },
        ];
    });

    const byPeriod = $derived.by(() => {
        const { unit, list: all } = inPeriods;
        const end = periodWidth - gutter;
        const first = all[0]?.slot ?? 0;
        const slot = end / ((all.at(-1)?.slot ?? 0) - first + 1);
        const bar = Math.min(18, Math.max(1.5, slot - 2));
        const most = Math.max(1, ...all.map((p) => p.count));
        const x = (p: { slot: number }) => (p.slot - first + 0.5) * slot;
        const y = (v: number) => PERIOD.base - ((v - periodScale.bottom) / (periodScale.top - periodScale.bottom)) * (PERIOD.base - PERIOD.top);
        const points = all.flatMap((p) => (p.mean === null ? [] : [{ x: x(p), y: y(p.mean) }]));
        return {
            unit,
            end,
            most,
            x,
            y,
            line: linePath(points),
            ends: points.length > 1 ? [points[0], points[points.length - 1]] : points,
            bars: all.map((p) => ({ slot: p.slot, x: x(p) - bar / 2, width: bar, height: (p.count / most) * PERIOD.bar })),
            find: (fraction: number) => {
                const target = fraction * periodWidth;
                return all.reduce((near, p, i) => (Math.abs(x(p) - target) < Math.abs(x(all[near]) - target) ? i : near), 0);
            },
        };
    });
    const periodAt = $derived(periodPick ? (inPeriods.list[periodPick.index] ?? null) : null);
    const periodNote = $derived(
        periodAt ? `${periodLabel(periodAt.start, byPeriod.unit)} · ${periodWidth < 300 ? "" : "平均 "}${periodAt.mean === null ? "DNF" : formatMs(periodAt.mean)} · #${periodAt.count}` : "",
    );

    const spread = $derived.by(() => {
        const { step, bins } = histogram(times, histWidth >= 450 ? 14 : 11);
        const tallest = Math.max(1, ...bins.map((b) => b.count));
        const peak = bins.findIndex((b) => b.count === tallest);
        const slot = bins.length ? Math.min(72, histWidth / bins.length) : 1;
        const labels = bins.map((b) => axisLabel(b.from));
        const every = Math.max(1, Math.ceil((Math.max(0, ...labels.map((t) => t.length)) * 6.8) / slot + 0.15));
        return {
            unit: step < 60000 ? `每 ${step / 1000} 秒一格` : `每 ${step / 60000} 分鐘一格`,
            bars: bins.map((b, i) => {
                const now = isTime(last) && last >= b.from && last < b.from + step;
                const height = (b.count / tallest) * HIST.tall;
                return {
                    from: b.from,
                    now,
                    x: (i + 0.14) * slot,
                    middle: (i + 0.5) * slot,
                    width: slot * 0.72,
                    y: HIST.base - height,
                    height,
                    count: b.count && (now || i === peak) ? String(b.count) : "",
                    label: i % every ? "" : labels[i],
                };
            }),
        };
    });

    const target = $derived(goals(rows));
    const under = $derived(goal ?? target.usual);
    const goalText = (ms: number) => (ms < 60000 ? `${axisLabel(ms)} 秒` : axisLabel(ms));

    const share = $derived.by(() => {
        const points = shareUnder(rows, under);
        const end = shareWidth - 44;
        const last = Math.max(1, points.length - 1);
        const x = (i: number) => 3 + (i / last) * (end - 7);
        const y = (percent: number) => HIST.base - (percent / 100) * (HIST.base - PERIOD.top);
        return {
            points,
            end,
            x,
            y,
            line: linePath(points.map((p, i) => ({ x: x(i), y: y(p.percent) }))),
            now: points.at(-1)?.percent ?? 0,
            find: (fraction: number) => Math.max(0, Math.min(points.length - 1, Math.round(((fraction * shareWidth - 3) / (end - 7)) * last))),
        };
    });
    const shareAt = $derived(sharePick ? (share.points[sharePick.index] ?? null) : null);
    const shareNote = $derived(shareAt ? `${dateLabel(shareAt.row.solve.createdAt)} · ${Math.round(shareAt.percent)}%` : "");

    const warm = $derived.by(() => {
        const { sittings, offsets } = warmUp(rows);
        const high = Math.max(300, ...offsets);
        const low = Math.min(-300, ...offsets);
        const end = warmWidth - 44;
        const y = (v: number) => 168 - ((v - low) / (high - low)) * 126;
        const points = offsets.map((v, k) => ({
            x: 18 + (k / (offsets.length - 1)) * (end - 36),
            y: y(v),
            textY: y(v) + (Math.round(v / 100) > 0 ? -13 : 24),
            text: signedSeconds(v),
            label: `${k * WARM_GROUP + 1}–${(k + 1) * WARM_GROUP}`,
        }));
        return { sittings, end, zero: y(0), points, line: linePath(points) };
    });

    const solveScrub = scrubber({
        find: (f) => trend.find(f),
        get: () => solvePick,
        set: (pick) => choose("solve", pick),
    });
    const periodScrub = scrubber({
        find: (f) => byPeriod.find(f),
        get: () => periodPick,
        set: (pick) => choose("period", pick),
    });
    const shareScrub = scrubber({
        find: (f) => share.find(f),
        get: () => sharePick,
        set: (pick) => choose("share", pick),
    });

    function clearOutside(e: PointerEvent) {
        if (!(e.target instanceof Element) || !e.target.closest("[data-scrub], .open-solve")) clear();
    }

    let pressed = { x: 0, y: 0 };

    function onpointerup(e: PointerEvent) {
        if (Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) <= 8) clearOutside(e);
    }
</script>

<svelte:window onkeydown={(e) => e.key === "Escape" && clear()} onpointerdown={(e) => (pressed = { x: e.clientX, y: e.clientY })} {onpointerup} />

{#snippet choices(label: string, options: { text: string; on: boolean; set: () => void }[])}
    <div class="choices" role="group" aria-label={label}>
        {#each options as o (o.text)}
            <button type="button" class="text-button choice" class:strong={o.on} aria-pressed={o.on} onclick={o.set}>{o.text}</button>
        {/each}
    </div>
{/snippet}

<main class="charts">
    <div class="hero">
        <span class="hero-label">
            <span>{hero.label}</span>
            {#if solveAt !== null}<span>ao{size} {formatResult(averages[solveAt])}</span>{/if}
        </span>
        <div class="hero-row">
            <span class="hero-number" class:long={hero.number.length > 7}><BigTime text={hero.number} /></span>
            {#if solveAt !== null}
                <button type="button" class="text-button strong open-solve" onclick={() => onopen(list[solveAt].solve.id)}>看這一次</button>
            {/if}
        </div>
    </div>

    <section class="trend" aria-label="走勢">
        <div class="plot" data-scrub role="presentation" bind:clientWidth={trendWidth} {...solveScrub}>
            <svg width={trendWidth} height={trend.height} role="img" aria-label="這 {list.length} 次成績的走勢，ao{size} 目前 {formatResult(last)}">
                {#each trendScale.ticks as t (t)}
                    <line x1="0" x2={trend.end} y1={trend.y(t)} y2={trend.y(t)} class="grid" />
                    <text x={trendWidth} y={trend.y(t) + 4} text-anchor="end">{axisLabel(t)}</text>
                {/each}
                {#each trend.dates as d (d.anchor + d.text)}<text x={d.x} y={trend.height - 6} text-anchor={d.anchor}>{d.text}</text>{/each}
                <path d={trend.dots} class="dots" stroke-width={trend.dotSize} />
                {#each trend.misses as x (x)}<text {x} y={trend.top - 2} text-anchor="middle" class="miss">×</text>{/each}
                <path d={trend.line} class="halo" stroke-width={lineWidth + 2} />
                <path d={trend.line} class="line" stroke-width={lineWidth} />
                {#if isTime(last)}<circle cx={trend.x(list.length - 1)} cy={trend.y(last)} r="4" class="ink" />{/if}
                {#if trend.best}
                    <circle cx={trend.best.x} cy={trend.best.y} r="4" class="gold" />
                    <text x={trend.best.textX} y={trend.best.y + 19} text-anchor={trend.best.anchor} class="ink">{trend.best.text}</text>
                {/if}
                {#if solveAt !== null}
                    {@const r = list[solveAt].result}
                    <line x1={trend.x(solveAt)} x2={trend.x(solveAt)} y1={trend.top - 16} y2={trend.base} class="cursor" />
                    <circle cx={trend.x(solveAt)} cy={isTime(r) ? trend.y(r) : trend.top - 6} r="5" class="chosen" />
                {/if}
            </svg>
            <input
                type="range"
                min="1"
                max={list.length}
                value={(solveAt ?? list.length - 1) + 1}
                aria-label="選一次成績"
                aria-valuetext={solveAt === null ? "還沒選" : `${hero.label}，${hero.number}，${clockLabel(list[solveAt].solve.createdAt)}`}
                oninput={(e) => choose("solve", { index: Number(e.currentTarget.value) - 1, pinned: true })}
            />
        </div>

        <div class="controls">
            {@render choices(
                "範圍",
                RANGES.map((r) => ({ text: r === "all" ? "全部" : String(r), on: range === r, set: () => setRange(r) })),
            )}
            {@render choices(
                "平均線",
                AVERAGE_SIZES.map((n) => ({ text: `ao${n}`, on: size === n, set: () => (size = n) })),
            )}
        </div>
    </section>

    <dl>
        {#each facts as fact (fact.label)}
            <div><dt>{fact.label}</dt><dd>{fact.value}</dd></div>
        {/each}
    </dl>

    <div class="more">
        {#if inPeriods.list.length > 1}
            <section>
                <div class="title"><h2>{UNIT_TITLE[byPeriod.unit]}</h2><span
                        >{periodNote}{#if periodAt && periodPick?.pinned}<button type="button" class="open-solve open-period" onclick={() => onopenperiod(periodAt.last)}>{OPEN_PERIOD[byPeriod.unit]}</button>{/if}</span
                    ></div>
                <div class="plot" data-scrub role="presentation" bind:clientWidth={periodWidth} {...periodScrub}>
                    <svg width={periodWidth} height={PERIOD.height} role="img" aria-label="{UNIT_TITLE[byPeriod.unit]}的平均和次數">
                        {#each periodScale.ticks as t (t)}
                            <line x1="0" x2={byPeriod.end} y1={byPeriod.y(t)} y2={byPeriod.y(t)} class="grid" />
                            <text x={periodWidth} y={byPeriod.y(t) + 4} text-anchor="end">{axisLabel(t)}</text>
                        {/each}
                        {#each byPeriod.bars as b (b.slot)}
                            <rect x={b.x} y={PERIOD.foot - b.height} width={b.width} height={b.height} rx={Math.min(1.5, b.width / 2)} />
                        {/each}
                        <text x={periodWidth} y={PERIOD.foot - PERIOD.bar + 4} text-anchor="end">{byPeriod.most}</text>
                        <line x1="0" x2={byPeriod.end} y1={PERIOD.foot} y2={PERIOD.foot} class="grid" />
                        <text x="0" y={PERIOD.foot + 18}>{shortDate(inPeriods.list[0].start)}</text>
                        <text x={byPeriod.end} y={PERIOD.foot + 18} text-anchor="end">{shortDate(inPeriods.list[inPeriods.list.length - 1].start)}</text>
                        {#if periodAt}<line x1={byPeriod.x(periodAt)} x2={byPeriod.x(periodAt)} y1="14" y2={PERIOD.foot} class="cursor" />{/if}
                        <path d={byPeriod.line} class="line" stroke-width={lineWidth} />
                        {#each byPeriod.ends as p (p.x)}<circle cx={p.x} cy={p.y} r="4" class="ink" />{/each}
                        {#if periodAt && periodAt.mean !== null}<circle cx={byPeriod.x(periodAt)} cy={byPeriod.y(periodAt.mean)} r="5" class="chosen" />{/if}
                    </svg>
                    <input
                        type="range"
                        min="1"
                        max={inPeriods.list.length}
                        value={(periodPick?.index ?? inPeriods.list.length - 1) + 1}
                        aria-label="選一段日期"
                        aria-valuetext={periodAt ? periodNote : "還沒選"}
                        oninput={(e) => choose("period", { index: Number(e.currentTarget.value) - 1, pinned: true })}
                    />
                </div>
            </section>
        {/if}

        {#if times.length >= 5}
            <section>
                <div class="title"><h2>分布</h2></div>
                <div class="plot" bind:clientWidth={histWidth}>
                    <svg width={histWidth} height={HIST.height} role="img" aria-label="成績分布，{spread.unit}">
                        {#each spread.bars as b (b.from)}
                            <rect x={b.x} y={b.y} width={b.width} height={b.height} rx="1.5" class:now={b.now} />
                            <text x={b.middle} y={b.y - 7} text-anchor="middle" class="ink">{b.count}</text>
                            <text x={b.middle} y={HIST.base + 18} text-anchor="middle">{b.label}</text>
                        {/each}
                        <line x1="0" x2={histWidth} y1={HIST.base} y2={HIST.base} class="grid" />
                    </svg>
                </div>
            </section>
        {/if}

        {#if rows.length >= 200}
            <section>
                <div class="title"><h2>低於 {goalText(under)}</h2><span>{shareNote}</span></div>
                <div class="plot" data-scrub role="presentation" bind:clientWidth={shareWidth} {...shareScrub}>
                    <svg width={shareWidth} height={HIST.height} role="img" aria-label="每 100 次裡低於 {goalText(under)}的比例，現在 {Math.round(share.now)}%">
                        {#each [0, 50, 100] as t (t)}
                            <line x1="0" x2={share.end} y1={share.y(t)} y2={share.y(t)} class="grid" />
                            <text x={shareWidth} y={share.y(t) + 4} text-anchor="end">{t}%</text>
                        {/each}
                        <text x="0" y={HIST.base + 18}>{shortDate(share.points[0].row.solve.createdAt)}</text>
                        <text x={share.end} y={HIST.base + 18} text-anchor="end">{shortDate(rows[rows.length - 1].solve.createdAt)}</text>
                        {#if shareAt && sharePick}<line x1={share.x(sharePick.index)} x2={share.x(sharePick.index)} y1="14" y2={HIST.base} class="cursor" />{/if}
                        <path d={share.line} class="line" stroke-width={lineWidth} />
                        <circle cx={share.x(share.points.length - 1)} cy={share.y(share.now)} r="4" class="ink" />
                        {#if shareAt && sharePick}
                            <circle cx={share.x(sharePick.index)} cy={share.y(shareAt.percent)} r="5" class="chosen" />
                        {:else}
                            <text x={share.end} y={share.y(share.now) + (share.now > 85 ? 22 : -12)} text-anchor="end" class="ink">{Math.round(share.now)}%</text>
                        {/if}
                    </svg>
                    <input
                        type="range"
                        min="1"
                        max={share.points.length}
                        value={(sharePick?.index ?? share.points.length - 1) + 1}
                        aria-label="選一個時間點"
                        aria-valuetext={shareAt ? shareNote : "還沒選"}
                        oninput={(e) => choose("share", { index: Number(e.currentTarget.value) - 1, pinned: true })}
                    />
                </div>
                <div class="goals">
                    {@render choices(
                        "目標",
                        target.choices.map((ms) => ({ text: goalText(ms), on: ms === under, set: () => (goal = ms) })),
                    )}
                </div>
            </section>
        {/if}

        {#if warm.sittings >= 10}
            <section>
                <div class="title"><h2>暖身</h2></div>
                <div class="plot" bind:clientWidth={warmWidth}>
                    <svg width={warmWidth} height={HIST.height} role="img" aria-label="一輪練習裡每 5 次和平常差幾秒：{warm.points.map((p) => p.text).join('、')}">
                        <line x1="0" x2={warm.end} y1={warm.zero} y2={warm.zero} class="grid" />
                        <text x={warmWidth} y={warm.zero + 4} text-anchor="end" class="word">平常</text>
                        <path d={warm.line} class="line" stroke-width={lineWidth} />
                        {#each warm.points as p (p.label)}
                            <circle cx={p.x} cy={p.y} r="4" class="ink" />
                            <text x={p.x} y={p.textY} text-anchor="middle" class="ink">{p.text}</text>
                            <text x={p.x} y={HIST.base + 18} text-anchor="middle">{p.label}</text>
                        {/each}
                    </svg>
                </div>
            </section>
        {/if}
    </div>
</main>

<style>
    .charts {
        padding-top: 16px;
    }

    .trend {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .hero {
        display: flex;
        margin-bottom: 12px;
        flex-direction: column;
        gap: 6px;
        white-space: nowrap;
    }

    .hero-label {
        display: flex;
        gap: 16px;
        font: 500 0.875rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
        color: var(--muted);
    }

    .hero-row {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .hero-number {
        margin-left: -3px;
        font: 500 3rem/3.25rem var(--times);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.06em * var(--times-tight));
    }

    .hero-number.long {
        font-size: 2.5rem;
    }

    .open-solve,
    .choice {
        font-size: 0.875rem;
        white-space: nowrap;
    }

    .open-period {
        position: relative;
        margin-left: 12px;
        font: 600 0.8125rem/1.25rem var(--ui);
        text-decoration: underline;
        text-underline-offset: 4px;
    }

    .open-period::after {
        content: "";
        position: absolute;
        inset: -12px -10px;
    }

    .plot {
        position: relative;
        min-width: 0;
        border-radius: 6px;
    }

    .plot[data-scrub] {
        cursor: crosshair;
        touch-action: pan-y;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
    }

    .plot:has(input:focus-visible) {
        outline: 2px solid var(--focus);
        outline-offset: 4px;
    }

    svg {
        display: block;
        overflow: visible;
    }

    input {
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 20px;
        margin: 0;
        opacity: 0;
        pointer-events: none;
    }

    text {
        fill: var(--muted);
        font: 500 12px var(--times);
        letter-spacing: calc(-0.04em * var(--times-tight));
    }

    .word {
        font-family: var(--ui);
        letter-spacing: 0;
    }

    text.ink {
        paint-order: stroke;
        stroke: var(--bg);
        stroke-width: 4px;
        stroke-linejoin: round;
    }

    .miss {
        font: 600 12px/1 sans-serif;
    }

    path {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    rect {
        fill: var(--mark);
    }

    .dots {
        stroke: var(--dot);
    }

    .grid {
        stroke: var(--line);
    }

    .halo {
        stroke: var(--bg);
    }

    .line,
    .cursor {
        stroke: var(--ink);
    }

    .ink,
    .now,
    .chosen {
        fill: var(--ink);
    }

    .chosen {
        stroke: var(--bg);
        stroke-width: 2;
    }

    .gold {
        fill: var(--star);
    }

    .controls {
        display: flex;
        justify-content: space-between;
        margin-inline: -10px;
    }

    .goals {
        margin: 0 -10px;
    }

    .choices {
        display: flex;
    }

    dl {
        display: grid;
        max-width: 520px;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        margin: 24px 0 0;
    }

    dt {
        font: 500 0.8125rem/1.125rem var(--ui);
        color: var(--muted);
    }

    dd {
        margin: 6px 0 0;
        font: 500 1.25rem/1.625rem var(--times);
        font-variant-numeric: tabular-nums;
        letter-spacing: calc(-0.04em * var(--times-tight));
        white-space: nowrap;
    }

    .more {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
        gap: 40px 56px;
        margin-top: 40px;
    }

    .more section {
        display: flex;
        min-width: 0;
        flex-direction: column;
        gap: 8px;
    }

    .title {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 12px;
        font: 500 0.8125rem/1.25rem var(--ui);
        font-variant-numeric: tabular-nums;
    }

    .title h2 {
        flex: none;
        margin: 0;
        font: 600 1rem/1.25rem var(--ui);
    }

    @media (max-width: 360px) {
        .controls {
            margin-inline: -6px;
        }

        .controls .choice {
            padding-inline: 6px;
        }

        dd {
            font-size: 1.0625rem;
        }
    }

    @media (min-width: 700px) {
        .charts {
            display: grid;
            grid-template: "hero facts" "trend trend" "more more" / minmax(0, 1fr) auto;
            align-items: end;
        }

        .hero {
            grid-area: hero;
        }

        .trend {
            grid-area: trend;
        }

        dl {
            grid-area: facts;
            grid-template-columns: repeat(3, auto);
            column-gap: 40px;
            margin: 0 0 17px;
        }

        .hero-number {
            margin-left: -4px;
            font-size: 4rem;
            line-height: 4.5rem;
        }

        .hero-number.long {
            font-size: 4rem;
        }

        .more {
            grid-area: more;
        }
    }
</style>
