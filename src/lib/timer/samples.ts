import { newSession, newSolve, type Penalty, type Session, type Solve } from "./schema";
import type { TimerStore } from "./store.svelte";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const SCRAMBLES = [
    "L U R U' F2 D' B' L U2 R' U2 L2 B2 D2 R U2 R D F'",
    "L U2 F' D R' L2 B' U' F R2 L2 U' F2 L2 U' L2 U' B2 D2 R2 L2",
    "R2 B D' B2 L' D2 F' U F2 L U2 L B2 L B2 D2 F2 R' U2 B'",
    "B' U F' R' F2 R2 L U F2 R2 F R2 B' R2 B L2 U2 L2 D2 B2",
    "L' F' B R U D R2 F D' F2 L2 B2 D2 F' U2 D2 F' L2 F2 D2 L'",
    "U' B L2 F R F2 B2 D F2 R2 D2 F2 D2 B R2 B' L2 B' U2 F2 R'",
    "L2 F' L2 D R' B' L F2 L R2 U B2 L2 U L2 F2 D F2 U2 R2 D'",
    "R' F2 L' B' R F L D' R' B2 U2 D2 F L2 D2 F' U2 B L2 F' D2",
];

interface Plan {
    name: string;
    days: number;
    perDay: number;
    from: number;
    to: number;
    spread: number;
    smartCube?: boolean;
}

const PLANS: Plan[] = [
    { name: "示範 雙手", days: 14, perDay: 36, from: 17500, to: 13500, spread: 3500, smartCube: true },
    { name: "示範 單手", days: 5, perDay: 12, from: 34000, to: 29000, spread: 7000 },
];

function randomFrom(seed: number) {
    let state = seed;
    return () => (state = (state * 48271) % 2147483647) / 2147483647;
}

const SAMPLE_SHARES = [0.13, 0.15, 0.13, 0.12, 0.11, 0.15, 0.21];

function stagesOf(timeMs: number, random: () => number): number[] {
    const parts = SAMPLE_SHARES.map((share) => share * (0.6 + 0.8 * random()));
    const whole = parts.reduce((sum, part) => sum + part, 0);
    let end = 0;
    return parts.map((part) => Math.min(timeMs, Math.round(((end += part) / whole) * timeMs)));
}

function penaltyFor(roll: number): Penalty {
    if (roll < 0.02) return "DNF";
    return roll < 0.06 ? "+2" : "OK";
}

export function sampleRecords(now: number): { sessions: Session[]; solves: Solve[] } {
    const random = randomFrom(20);
    const stageRandom = randomFrom(7);
    const sessions: Session[] = [];
    const solves: Solve[] = [];
    for (const { name, days, perDay, from, to, spread, smartCube } of PLANS) {
        const session = newSession(name, "333", now - days * DAY - sessions.length);
        sessions.unshift(session);
        const total = days * perDay;
        for (let i = 0; i < total; i++) {
            const day = days - 1 - Math.floor(i / perDay);
            const at = now - day * DAY - (perDay - (i % perDay)) * MINUTE;
            const form = from + ((to - from) * i) / total + Math.sin(i / 11) * spread * 0.2;
            const luck = (random() + random() + random() - 1.5) * spread;
            const scramble = SCRAMBLES[Math.floor(random() * SCRAMBLES.length)];
            const solve = newSolve({ sessionId: session.id, event: "333", scramble, timeMs: form + luck }, at);
            solves.push({ ...solve, penalty: penaltyFor(random()), favorite: random() < 0.02, stages: smartCube ? stagesOf(solve.timeMs, stageRandom) : null });
        }
    }
    return { sessions, solves };
}

export async function addSamples(store: TimerStore, now = Date.now()) {
    const records = sampleRecords(now);
    if (store.sessions.some((s) => s.name === records.sessions[0].name || s.name === records.sessions[1].name)) return;
    await store.importRecords(records);
    store.selectSession(records.solves[0].sessionId);
}
