import type { Building, Drop, ItemType, Quest, Recipe, ResourceNode, Stats, Coord } from './types';
import {
    ITEMS, RECIPES, ENERGY_REGEN_MS, BASE_MAX_ENERGY, WAREHOUSE_ENERGY, MARKET_SPREAD,
    ROBOTS, BUFFER_CAP, NODE_SPAWN_MS, BOOST_SLOTS,
} from './config';
import type { RobotKind } from './types';
import { spawnNode } from './world';

export interface EconomyState {
    money: number;
    inventory: Record<ItemType, number>;
    buildings: Building[];
    nodes: ResourceNode[];
    drops: Drop[];
    playerCell: Coord;
    nextSpawnAt: number;
    energy: number;
    lastEnergyAt: number;
    market: Record<ItemType, number>;
    xp: number;
    level: number;
    lastTickAt: number;
}

export type TickEvent =
    | { kind: 'built'; buildingId: string }
    | { kind: 'produced'; buildingId: string; item: ItemType; count: number }
    | { kind: 'spawned'; node: ResourceNode }
    | { kind: 'expired'; dropIds: string[] }
    | { kind: 'levelup'; level: number };

export function xpNeed(level: number): number { return level * 100; }
export function sellBonus(level: number): number { return 1 + (level - 1) * 0.05; }

export function robotPrice(kind: RobotKind, count: number): number {
    const c = ROBOTS[kind];
    return Math.round(c.basePrice * Math.pow(c.growth, count));
}

export function rushCost(b: Building, now: number): number {
    return Math.max(10, Math.ceil(Math.max(0, b.startedAt + b.buildMs - now) / 1000) * 2);
}

export function maxEnergy(buildings: Building[], now: number): number {
    let m = BASE_MAX_ENERGY;
    for (const b of buildings) if (b.type === 'warehouse' && now >= b.startedAt + b.buildMs) m += WAREHOUSE_ENERGY;
    return m;
}

export function unitPrice(mult: number, item: ItemType): number {
    return Math.max(1, Math.round(ITEMS[item].basePrice * mult));
}
export function buyUnitPrice(mult: number, item: ItemType): number {
    return Math.max(1, Math.round(ITEMS[item].basePrice * mult * MARKET_SPREAD));
}
export function clampMult(m: number): number { return Math.max(0.35, Math.min(2.5, m)); }

export function has(buf: Partial<Record<ItemType, number>>, need: Partial<Record<ItemType, number>>): boolean {
    for (const k of Object.keys(need) as ItemType[]) if ((buf[k] ?? 0) < (need[k] ?? 0)) return false;
    return true;
}

export function speedOf(b: Building): number { return b.boosts.includes('boost_speed') ? 1.5 : 1; }
export function yieldBonus(b: Building): number { return b.boosts.filter((x) => x === 'boost_yield').length; }
export function energyCost(b: Building, r: Recipe): number {
    return Math.max(0, r.energy - b.boosts.filter((x) => x === 'boost_eff').length);
}
export function outputFull(b: Building, r: Recipe): boolean {
    for (const k of Object.keys(r.out) as ItemType[]) if ((b.output[k] ?? 0) >= BUFFER_CAP) return true;
    return false;
}

export function recipeText(r: Recipe): string {
    const fmt = (o: Partial<Record<ItemType, number>>) =>
        (Object.keys(o) as ItemType[]).map((k) => o[k] + ITEMS[k].icon).join(' + ');
    return fmt(r.in) + ' → ' + fmt(r.out) + ' · ' + Math.round(r.ms / 1000) + 'с' + (r.energy > 0 ? ' · ⚡' + r.energy : '');
}

export function questProgress(
    q: Quest,
    s: { stats: Stats; buildings: Building[]; robots: { kind: RobotKind }[]; level: number; money: number },
    now: number,
): number {
    switch (q.kind) {
        case 'break': return s.stats.broken;
        case 'pickup': return s.stats.picked;
        case 'build': return s.buildings.filter((b) => b.type === q.building && now >= b.startedAt + b.buildMs).length;
        case 'produce': return s.stats.produced[q.item as ItemType] ?? 0;
        case 'earn': return s.stats.earned;
        case 'breaker': return s.robots.filter((r) => r.kind === 'breaker').length;
        case 'hauler': return s.robots.filter((r) => r.kind === 'hauler').length;
        case 'boost': return s.buildings.reduce((a, b) => a + b.boosts.filter(Boolean).length, 0);
        case 'level': return s.level;
        case 'money': return s.money;
    }
}

export function tick(s: EconomyState, now: number): { patch: Partial<EconomyState> | null; events: TickEvent[] } {
    const events: TickEvent[] = [];
    let changed = false;

    let buildings = s.buildings;
    let bChanged = false;
    const ensureB = () => { if (!bChanged) { buildings = s.buildings.slice(); bChanged = true; } };
    const setB = (i: number, b: Building) => { ensureB(); buildings[i] = b; };

    for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!b.builtNotified && now >= b.startedAt + b.buildMs) {
            setB(i, { ...b, builtNotified: true });
            events.push({ kind: 'built', buildingId: b.id });
            changed = true;
        }
    }

    const maxE = maxEnergy(buildings, now);
    let energy = s.energy;
    let lastEnergyAt = s.lastEnergyAt;
    if (energy < maxE) {
        while (now - lastEnergyAt >= ENERGY_REGEN_MS && energy < maxE) {
            energy++; lastEnergyAt += ENERGY_REGEN_MS; changed = true;
        }
    }

    let xp = s.xp;
    let level = s.level;

    for (let i = 0; i < buildings.length; i++) {
        let b = buildings[i];
        const recipe = RECIPES[b.type];
        if (!recipe || now < b.startedAt + b.buildMs) continue;
        const ms = recipe.ms / speedOf(b);
        const ecost = energyCost(b, recipe);
        const extra = yieldBonus(b);

        const start = (at: number) => {
            const input = { ...b.input };
            for (const k of Object.keys(recipe.in) as ItemType[]) input[k] = (input[k] ?? 0) - (recipe.in[k] ?? 0);
            if (ecost > 0) { if (energy === maxE) lastEnergyAt = at; energy -= ecost; }
            b = { ...b, input, cycleStartedAt: at };
            setB(i, b);
            changed = true;
        };

        let produced = 0;
        let vt = b.cycleStartedAt;
        while (vt !== null && now >= vt + ms) {
            const tEnd = vt + ms;
            const output = { ...b.output };
            for (const k of Object.keys(recipe.out) as ItemType[]) {
                output[k] = Math.min(BUFFER_CAP, (output[k] ?? 0) + (recipe.out[k] ?? 0) + extra);
            }
            xp += 8;
            produced++;
            b = { ...b, output, cycleStartedAt: null };
            setB(i, b);
            changed = true;
            vt = null;
            if (has(b.input, recipe.in) && energy >= ecost && !outputFull(b, recipe)) { start(tEnd); vt = tEnd; }
        }
        if (produced > 0) {
            events.push({ kind: 'produced', buildingId: b.id, item: Object.keys(recipe.out)[0] as ItemType, count: produced });
        }
        if (b.cycleStartedAt === null && has(b.input, recipe.in) && energy >= ecost && !outputFull(b, recipe)) start(now);
    }

    // новые узлы появляются в случайных свободных местах
    let nodes = s.nodes;
    let nextSpawnAt = s.nextSpawnAt;
    if (now >= nextSpawnAt) {
        const n = spawnNode(nodes, buildings, s.playerCell);
        nextSpawnAt = now + NODE_SPAWN_MS;
        changed = true;
        if (n) { nodes = [...nodes, n]; events.push({ kind: 'spawned', node: n }); }
    }

    // россыпь истлевает
    let drops = s.drops;
    const dead = drops.filter((d) => now >= d.expiresAt).map((d) => d.id);
    if (dead.length > 0) {
        drops = drops.filter((d) => now < d.expiresAt);
        events.push({ kind: 'expired', dropIds: dead });
        changed = true;
    }

    while (xp >= xpNeed(level)) { xp -= xpNeed(level); level++; events.push({ kind: 'levelup', level }); changed = true; }

    let market = s.market;
    let lastTickAt = s.lastTickAt;
    if (now - lastTickAt >= 1000) {
        const k = Math.min(1, (now - lastTickAt) / 1000) * 0.003;
        market = { ...s.market };
        for (const it of Object.keys(market) as ItemType[]) market[it] = clampMult(market[it] + (1 - market[it]) * k);
        lastTickAt = now;
        changed = true;
    }

    if (!changed) return { patch: null, events };
    return { patch: { buildings, nodes, drops, nextSpawnAt, energy, lastEnergyAt, xp, level, market, lastTickAt }, events };
}

export function emptyBoosts(): (null)[] { return Array.from({ length: BOOST_SLOTS }, () => null); }