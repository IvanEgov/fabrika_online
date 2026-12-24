import type { Building, BuildingType, ItemType } from './types';
import {
    BASE_SUPPLY_W, BASE_BATTERY_WH, RENEWABLE_GENERATORS, FUEL_GENERATORS,
    RECIPES, POWER_DRAW, STORAGE, STANDBY_FACTOR,
} from './config';
import { isBuilt } from './buildings';
import { BUILDING_CATEGORY_MAP } from './buildingCategories';

export interface PowerMods {
    supplyMul: number;
    drawMul: number;
    batteryBonus: number;
}

export interface Grid {
    supply: number;
    demand: number;
    powered: Set<string>;
    charge: number;
    cap: number;
    brownout: boolean;
}

export function wattsOf(type: BuildingType): number {
    const r = RENEWABLE_GENERATORS[type];
    if (r) return r.watts;
    const f = FUEL_GENERATORS[type];
    if (f) return f.watts;
    return 0;
}

export function drawOf(type: BuildingType, boosts: (string | null)[]): number {
    const base = RECIPES[type]?.power ?? POWER_DRAW[type] ?? 0;
    const eff = boosts.includes('boost_eff') ? 0.6 : 1;
    return Math.round(base * eff);
}

export function batteryCap(buildings: Building[], mods: PowerMods): number {
    let cap = BASE_BATTERY_WH + mods.batteryBonus;
    for (const b of buildings) {
        if (!isBuilt(b)) continue;
        const s = STORAGE[b.type];
        if (s) cap += s.battery;
    }
    return Math.round(cap * 10) / 10;
}

export function fuelReady(b: Building, now: number): boolean {
    const f = FUEL_GENERATORS[b.type];
    if (!f) return true;
    return (b.nextFuelConsumeAt ?? 0) > now;
}

export function supplyOf(buildings: Building[], mods: PowerMods, now: number): number {
    let w = BASE_SUPPLY_W;
    for (const b of buildings) {
        if (!isBuilt(b)) continue;
        const r = RENEWABLE_GENERATORS[b.type];
        if (r) { w += r.watts; continue; }
        const f = FUEL_GENERATORS[b.type];
        if (f && fuelReady(b, now)) w += f.watts;
    }
    return Math.round(w * mods.supplyMul);
}

const PRIORITY: Record<string, number> = { extract: 0, production: 1, science: 2, defense: 3 };

/**
 * Распределяет мощность: сначала добыча, затем цеха, затем наука.
 * Дефицит покрывается батареей; когда она пуста — часть зданий отключается.
 */
export function resolveGrid(
    buildings: Building[],
    mods: PowerMods,
    chargeWh: number,
    dtSec: number,
    now: number,
    wants: Set<string>,
): Grid {
    const cap = batteryCap(buildings, mods);
    const supply = supplyOf(buildings, mods, now);
    const dt = Math.max(0, Math.min(60, dtSec));

    const consumers = buildings
        .filter((b) => isBuilt(b) && drawOf(b.type, b.boosts) > 0)
        .map((b) => {
            const full = drawOf(b.type, b.boosts) * mods.drawMul;
            const active = wants.has(b.id);
            return {
                id: b.id,
                draw: Math.round(active ? full : full * STANDBY_FACTOR),
                active,
                prio: PRIORITY[BUILDING_CATEGORY_MAP[b.type]] ?? 4,
            };
        })
        .sort((a, b) => a.prio - b.prio || a.draw - b.draw);

    const demand = consumers.reduce((a, c) => a + c.draw, 0);
    const powered = new Set<string>();

    if (demand <= supply) {
        for (const c of consumers) powered.add(c.id);
        const surplus = supply - demand;
        const charge = Math.min(cap, chargeWh + (surplus * dt) / 3600);
        return { supply, demand, powered, charge: round1(charge), cap, brownout: false };
    }

    const fromBattery = dt > 0 ? (chargeWh * 3600) / dt : 0;
    let budget = supply + fromBattery;
    let used = 0;
    for (const c of consumers) {
        if (c.draw <= budget - used) {
            powered.add(c.id);
            used += c.draw;
        }
    }
    const deficit = used - supply;
    const charge = Math.max(0, chargeWh - (Math.max(0, deficit) * dt) / 3600);
    const brownout = consumers.some((c) => c.active && !powered.has(c.id));
    return { supply, demand, powered, charge: round1(charge), cap, brownout };
}

function round1(n: number): number { return Math.round(n * 10) / 10; }

export function fmtW(w: number): string {
    if (w >= 1_000_000) return (w / 1_000_000).toFixed(2) + ' МВт';
    if (w >= 1000) return (w / 1000).toFixed(1) + ' кВт';
    return Math.round(w) + ' Вт';
}

export function fuelOf(type: BuildingType): { fuel: ItemType; amount: number; intervalMs: number } | null {
    const f = FUEL_GENERATORS[type];
    return f ? { fuel: f.fuel, amount: f.amount, intervalMs: f.intervalMs } : null;
}