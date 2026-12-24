import type { Building, BuildingType } from './types';
import { upkeepOf, STORAGE, RENEWABLE_GENERATORS, FUEL_GENERATORS } from './config';
import { isBuilt } from './buildings';

/** Сколько минут неоплаченного содержания доводит кризис до максимума. */
export const CRISIS_MINUTES = 4;
/** Максимальная доля построек, которые можно законсервировать. */
export const MAX_SHUTDOWN = 0.8;
/** Какая доля свободных монет уходит на погашение долга каждую минуту. */
export const DEBT_REPAY_SHARE = 0.5;

const PROTECTED = new Set<BuildingType>(['forester', 'farm', 'well', 'quarry', 'wall', 'lamp']);

/** Добыча, склады и генераторы не консервируются — иначе остров не сможет выбраться из долга. */
export function isProtected(t: BuildingType): boolean {
    return PROTECTED.has(t) || !!STORAGE[t] || !!RENEWABLE_GENERATORS[t] || !!FUEL_GENERATORS[t];
}

export function fullUpkeep(buildings: Building[]): number {
    let s = 0;
    for (const b of buildings) if (isBuilt(b)) s += upkeepOf(b.type);
    return s;
}

export function crisisLevel(debt: number, upkeep: number): number {
    if (debt <= 0 || upkeep <= 0) return 0;
    return Math.max(0, Math.min(1, debt / (upkeep * CRISIS_MINUTES)));
}

/** Дорогие постройки консервируются первыми, дешёвая добыча остаётся живой. */
export function mothballSet(buildings: Building[], debt: number): Set<string> {
    const out = new Set<string>();
    const level = crisisLevel(debt, fullUpkeep(buildings));
    if (level <= 0) return out;
    const eligible = buildings.filter((b) => isBuilt(b) && !isProtected(b.type));
    eligible.sort((a, b) => upkeepOf(b.type) - upkeepOf(a.type));
    const n = Math.floor(eligible.length * MAX_SHUTDOWN * level);
    for (let i = 0; i < n; i++) out.add(eligible[i].id);
    return out;
}

export function activeUpkeep(buildings: Building[], offline: Set<string>): number {
    let s = 0;
    for (const b of buildings) if (isBuilt(b) && !offline.has(b.id)) s += upkeepOf(b.type);
    return s;
}

export function debtMinutes(debt: number, upkeep: number): number {
    if (upkeep <= 0) return 0;
    return debt / upkeep;
}