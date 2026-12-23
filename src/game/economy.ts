import type {
    Belt, Building, Drop, ItemType, Quest, Recipe, ResourceNode, Splitter, Stats, Coord, RobotKind, TechId, Skills,
} from './types';
import {
    ITEMS, RECIPES, ENERGY_REGEN_MS, BASE_MAX_ENERGY, ROBOTS, BUFFER_CAP, NODE_SPAWN_MS, BELT,
    RENEWABLE_GENERATORS, FUEL_GENERATORS,
} from './config';
import { spawnNode } from './world';
import { footprint, isBuilt } from './buildings';
import { isStorage, storageEnergy, storeAccepts, slotsOf, storedTotal } from './storage';
import { networkStep } from './flowNetwork';
import type { FlowWork } from './flowNetwork';
import { computeBonuses, familySpeed } from './bonuses';

export interface EconomyState {
    money: number;
    inventory: Record<ItemType, number>;
    buildings: Building[];
    belts: Record<string, Belt>;
    splitters: Record<string, Splitter>;
    beltPhase: number;
    islandRadius: number;
    techs: TechId[];
    skills: Skills;
    lastIncomeAt: number;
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
    stats: Stats;
}

export type TickEvent =
    | { kind: 'built'; buildingId: string }
    | { kind: 'produced'; buildingId: string; item: ItemType; count: number }
    | { kind: 'spawned'; node: ResourceNode }
    | { kind: 'expired'; dropIds: string[] }
    | { kind: 'exported'; item: ItemType; count: number }
    | { kind: 'stored'; count: number }
    | { kind: 'income'; amount: number }
    | { kind: 'researched'; id: TechId }
    | { kind: 'levelup'; level: number };

export function xpNeed(level: number): number { return level * 100; }
export function sellBonus(level: number, trade: number, mul = 1): number {
    return (1 + (level - 1) * 0.05 + trade * 0.04) * mul;
}
export function robotPrice(kind: RobotKind, count: number): number {
    const c = ROBOTS[kind];
    return Math.round(c.basePrice * Math.pow(c.growth, count));
}
export function rushCost(b: Building, now: number): number {
    return Math.max(10, Math.ceil(Math.max(0, b.startedAt + b.buildMs - now) / 1000) * 2);
}
export function maxEnergy(buildings: Building[], now: number, bonus = 0): number {
    let m = BASE_MAX_ENERGY + bonus;
    for (const b of buildings) {
        if (!isBuilt(b)) continue;
        if (isStorage(b.type)) m += storageEnergy(b.type);
        const r = RENEWABLE_GENERATORS[b.type];
        if (r) m += r.cap;
        const f = FUEL_GENERATORS[b.type];
        if (f) m += f.cap;
    }
    return m;
}
export function unitPrice(mult: number, item: ItemType): number {
    return Math.max(1, Math.round(ITEMS[item].basePrice * mult));
}
export function buyUnitPrice(mult: number, item: ItemType, spread: number): number {
    return Math.max(1, Math.round(ITEMS[item].basePrice * mult * spread));
}
export function clampMult(m: number): number { return Math.max(0.35, Math.min(2.5, m)); }

export function has(buf: Partial<Record<ItemType, number>>, need: Partial<Record<ItemType, number>>): boolean {
    for (const k of Object.keys(need) as ItemType[]) if ((buf[k] ?? 0) < (need[k] ?? 0)) return false;
    return true;
}
export function speedOf(b: Building): number {
    return b.boosts.includes('boost_speed') || b.boosts.includes('fertilizer') ? 1.5 : 1;
}
export function yieldBonus(b: Building): number {
    return b.boosts.filter((x) => x === 'boost_yield' || x === 'fertilizer').length;
}
export function energyCost(b: Building, r: Recipe, mul = 1): number {
    const base = Math.max(0, r.energy - b.boosts.filter((x) => x === 'boost_eff').length);
    return Math.ceil(base * mul);
}
export function outputFull(b: Building, r: Recipe): boolean {
    for (const k of Object.keys(r.out) as ItemType[]) if ((b.output[k] ?? 0) >= BUFFER_CAP) return true;
    return false;
}
export function recipeText(r: Recipe): string {
    const fmt = (o: Partial<Record<ItemType, number>>) =>
        (Object.keys(o) as ItemType[]).map((k) => o[k] + ITEMS[k].icon).join(' + ');
    const src = Object.keys(r.in).length === 0 ? 'из земли' : fmt(r.in);
    return src + ' → ' + fmt(r.out) + ' · ' + Math.round(r.ms / 1000) + 'с' + (r.energy > 0 ? ' · 🔋' + r.energy : '');
}
export function buildingAtCell(buildings: Building[], c: Coord): Building | null {
    for (const b of buildings) {
        if (c.x < b.x || c.y < b.y) continue;
        if (footprint(b.type, b.x, b.y).some((f) => f.x === c.x && f.y === c.y)) return b;
    }
    return null;
}
export function acceptsItem(b: Building, item: ItemType, cap = 100): boolean {
    if (isStorage(b.type)) return storeAccepts(slotsOf(b), item, cap);
    const r = RECIPES[b.type];
    if (!r || (r.in[item] ?? 0) <= 0) return false;
    return (b.input[item] ?? 0) < BUFFER_CAP;
}

export function questProgress(
    q: Quest,
    s: {
        stats: Stats; buildings: Building[]; belts: Record<string, Belt>;
        robots: { kind: RobotKind }[]; level: number; money: number; islandRadius: number; techs: TechId[];
    },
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
        case 'belts': return Object.keys(s.belts).length;
        case 'exported': return s.stats.exported;
        case 'stored': return Object.values(storedTotal(s.buildings)).reduce((a, b) => a + b, 0);
        case 'radius': return s.islandRadius;
        case 'techs': return s.techs.length;
        case 'level': return s.level;
        case 'money': return s.money;
    }
}

export function tick(s: EconomyState, now: number): { patch: Partial<EconomyState> | null; events: TickEvent[] } {
    const events: TickEvent[] = [];
    let changed = false;
    const bon = computeBonuses(s.buildings, s.techs, s.skills, now);

    const buildings = s.buildings.map((b) => ({ ...b, slots: b.slots ? b.slots.map((x) => ({ ...x })) : undefined }));
    const inventory = { ...s.inventory };
    let money = s.money;
    let belts: Record<string, Belt> = {};
    for (const k of Object.keys(s.belts)) belts[k] = { ...s.belts[k] };
    let splitters: Record<string, Splitter> = {};
    for (const k of Object.keys(s.splitters)) {
        splitters[k] = { ...s.splitters[k], outFilters: { ...s.splitters[k].outFilters }, priority: [...s.splitters[k].priority] };
    }
    const work: FlowWork = { buildings, belts, splitters, inventory };

    for (const b of buildings) {
        if (!b.builtNotified && now >= b.startedAt + b.buildMs) {
            b.builtNotified = true;
            events.push({ kind: 'built', buildingId: b.id });
            changed = true;
        }
    }

    let actualRegen = 1;
    let maxE = BASE_MAX_ENERGY + bon.energyCap - 10;

    for (const b of buildings) {
        if (!isBuilt(b)) continue;
        const r = RENEWABLE_GENERATORS[b.type];
        if (r) actualRegen += r.rate;
    }
    actualRegen *= bon.regen / Math.max(0.01, 1 + sumGenRate(buildings));

    for (const b of buildings) {
        const f = FUEL_GENERATORS[b.type];
        if (!f || !isBuilt(b)) continue;
        const nextAt = b.nextFuelConsumeAt ?? 0;
        if (now >= nextAt) {
            const stored = storedTotal(buildings);
            const available = (inventory[f.fuel] ?? 0) + (stored[f.fuel] ?? 0);
            if (available >= f.amount) {
                let need = f.amount;
                const fromInv = Math.min(inventory[f.fuel] ?? 0, need);
                inventory[f.fuel] = (inventory[f.fuel] ?? 0) - fromInv;
                need -= fromInv;
                if (need > 0) {
                    for (const bld of buildings) {
                        if (need <= 0) break;
                        if (!bld.slots) continue;
                        for (const sl of bld.slots) {
                            if (need <= 0) break;
                            if (sl.item !== f.fuel || sl.n <= 0) continue;
                            const take = Math.min(sl.n, need);
                            sl.n -= take;
                            need -= take;
                            if (sl.n === 0) sl.item = null;
                        }
                    }
                }
                b.nextFuelConsumeAt = now + f.intervalMs;
                actualRegen += f.rate;
                changed = true;
            } else {
                b.nextFuelConsumeAt = now + 5000;
                changed = true;
            }
        } else {
            actualRegen += f.rate;
        }
    }

    let energy = Math.min(s.energy, maxE);
    if (energy !== s.energy) changed = true;
    let lastEnergyAt = s.lastEnergyAt;
    if (energy < maxE) {
        const regenMs = ENERGY_REGEN_MS / Math.max(0.05, actualRegen);
        let guard = 0;
        while (now - lastEnergyAt >= regenMs && energy < maxE && guard < 500) {
            energy++;
            lastEnergyAt += regenMs;
            changed = true;
            guard++;
        }
    } else if (now - lastEnergyAt >= ENERGY_REGEN_MS) {
        lastEnergyAt = now;
        changed = true;
    }

    let xp = s.xp;
    let level = s.level;

    for (const b of buildings) {
        const recipe = RECIPES[b.type];
        if (!recipe || now < b.startedAt + b.buildMs) continue;
        const ms = recipe.ms / (speedOf(b) * bon.prod * familySpeed(b.type, s.skills));
        const ecost = energyCost(b, recipe, bon.energyCostMul);
        const extra = yieldBonus(b);
        const start = (at: number) => {
            const input = { ...b.input };
            for (const k of Object.keys(recipe.in) as ItemType[]) input[k] = (input[k] ?? 0) - (recipe.in[k] ?? 0);
            if (ecost > 0) {
                if (energy >= maxE) lastEnergyAt = at;
                energy -= ecost;
            }
            b.input = input;
            b.cycleStartedAt = at;
            changed = true;
        };
        let produced = 0;
        let vt = b.cycleStartedAt;
        let guard = 0;
        while (vt !== null && now >= vt + ms && guard < 400) {
            guard++;
            const tEnd = vt + ms;
            const output = { ...b.output };
            for (const k of Object.keys(recipe.out) as ItemType[]) {
                output[k] = Math.min(BUFFER_CAP, (output[k] ?? 0) + (recipe.out[k] ?? 0) + extra);
            }
            xp += 8 * bon.xp;
            produced++;
            b.output = output;
            b.cycleStartedAt = null;
            changed = true;
            vt = null;
            if (has(b.input, recipe.in) && energy >= ecost && !outputFull(b, recipe)) {
                start(tEnd);
                vt = tEnd;
            }
        }
        if (produced > 0) events.push({ kind: 'produced', buildingId: b.id, item: Object.keys(recipe.out)[0] as ItemType, count: produced });
        if (b.cycleStartedAt === null && has(b.input, recipe.in) && energy >= ecost && !outputFull(b, recipe)) start(now);
    }

    let beltPhase = s.beltPhase;
    const tickMs = BELT.tickMs / bon.belt;
    const flowCount = Object.keys(work.belts).length + Object.keys(work.splitters).length;
    if (flowCount > 0 && now - beltPhase >= tickMs) {
        const steps = Math.min(BELT.maxCatchUp, Math.floor((now - beltPhase) / tickMs));
        for (let i = 0; i < steps; i++) {
            const r = networkStep(work, now, bon.slotCap);
            if (r.exported > 0) events.push({ kind: 'exported', item: r.exportItem, count: r.exported });
            if (r.stored > 0) events.push({ kind: 'stored', count: r.stored });
        }
        belts = work.belts;
        splitters = work.splitters;
        beltPhase = now;
        changed = true;
    } else if (flowCount === 0 && beltPhase !== now) {
        beltPhase = now;
    }

    let lastIncomeAt = s.lastIncomeAt;
    if (bon.income > 0) {
        let guard = 0;
        while (now - lastIncomeAt >= 60000 && guard < 720) {
            lastIncomeAt += 60000;
            const amount = Math.round(bon.income);
            money += amount;
            events.push({ kind: 'income', amount });
            changed = true;
            guard++;
        }
    } else if (now - lastIncomeAt >= 60000) {
        lastIncomeAt = now;
    }

    let nodes = s.nodes;
    let nextSpawnAt = s.nextSpawnAt;
    if (now >= nextSpawnAt) {
        const n = spawnNode(nodes, buildings, belts, splitters, s.playerCell, s.islandRadius, bon.hpDelta);
        nextSpawnAt = now + NODE_SPAWN_MS;
        changed = true;
        if (n) {
            nodes = [...nodes, n];
            events.push({ kind: 'spawned', node: n });
        }
    }

    let drops = s.drops;
    const dead = drops.filter((d) => now >= d.expiresAt).map((d) => d.id);
    if (dead.length > 0) {
        drops = drops.filter((d) => now < d.expiresAt);
        events.push({ kind: 'expired', dropIds: dead });
        changed = true;
    }

    let stats = s.stats;
    for (const e of events) {
        if (e.kind === 'exported') { stats = { ...stats, exported: stats.exported + e.count }; changed = true; }
        if (e.kind === 'stored') { stats = { ...stats, stored: stats.stored + e.count }; changed = true; }
    }

    while (xp >= xpNeed(level)) {
        xp -= xpNeed(level);
        level++;
        events.push({ kind: 'levelup', level });
        changed = true;
    }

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
    return {
        patch: {
            buildings, inventory, money, belts, splitters, beltPhase, nodes, drops, nextSpawnAt,
            energy, lastEnergyAt, lastIncomeAt, xp, level, market, lastTickAt, stats,
        },
        events,
    };
}

function sumGenRate(buildings: Building[]): number {
    let r = 0;
    for (const b of buildings) {
        if (!isBuilt(b)) continue;
        const a = RENEWABLE_GENERATORS[b.type];
        if (a) r += a.rate;
        const f = FUEL_GENERATORS[b.type];
        if (f) r += f.rate;
    }
    return r;
}