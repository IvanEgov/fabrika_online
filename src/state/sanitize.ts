import { useGameStore } from './store';
import { ALL_ITEMS, BUILDINGS, BOOST_TYPES } from '../game/config';
import { TECH_BY_ID } from '../game/techs';
import { emptySkills } from '../game/skills';
import { isStorage, emptySlots } from '../game/storage';
import type { BoostType, ItemType } from '../game/types';

export interface SanitizeReport {
    removedItemKeys: string[];
    removedBuildings: number;
    removedTechs: string[];
    clearedCargo: number;
    clearedSlots: number;
    clearedBoosts: number;
    fixedNumbers: number;
    ranAt: number;
}

let last: SanitizeReport = {
    removedItemKeys: [], removedBuildings: 0, removedTechs: [],
    clearedCargo: 0, clearedSlots: 0, clearedBoosts: 0, fixedNumbers: 0, ranAt: 0,
};

export function lastSanitizeReport(): SanitizeReport { return last; }

const ITEM_SET = new Set<string>(ALL_ITEMS);
const BOOST_SET = new Set<string>(BOOST_TYPES);

function num(v: unknown, fallback: number, report: SanitizeReport): number {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    report.fixedNumbers++;
    return fallback;
}

function cleanRecord(src: unknown, report: SanitizeReport, fallback: number): Record<ItemType, number> {
    const out = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) out[it] = fallback;
    if (src && typeof src === 'object') {
        for (const k of Object.keys(src as Record<string, unknown>)) {
            if (!ITEM_SET.has(k)) { report.removedItemKeys.push(k); continue; }
            out[k as ItemType] = num((src as Record<string, unknown>)[k], fallback, report);
        }
    }
    return out;
}

export function sanitizeStore(): SanitizeReport {
    const report: SanitizeReport = {
        removedItemKeys: [], removedBuildings: 0, removedTechs: [],
        clearedCargo: 0, clearedSlots: 0, clearedBoosts: 0, fixedNumbers: 0, ranAt: Date.now(),
    };
    const s = useGameStore.getState() as unknown as Record<string, unknown>;

    const inventory = cleanRecord(s.inventory, report, 0);
    const market = cleanRecord(s.market, report, 1);
    const rawStats = (s.stats ?? {}) as Record<string, unknown>;
    const produced = cleanRecord(rawStats.produced, report, 0);

    const buildingsSrc = Array.isArray(s.buildings) ? s.buildings : [];
    const buildings: Record<string, unknown>[] = [];
    for (const raw of buildingsSrc) {
        const b = raw as Record<string, unknown>;
        const type = String(b.type ?? '');
        if (!BUILDINGS[type as keyof typeof BUILDINGS]) { report.removedBuildings++; continue; }
        const input: Partial<Record<ItemType, number>> = {};
        const output: Partial<Record<ItemType, number>> = {};
        for (const src of [b.input, b.output]) {
            const dst = src === b.input ? input : output;
            if (src && typeof src === 'object') {
                for (const k of Object.keys(src as Record<string, unknown>)) {
                    if (!ITEM_SET.has(k)) { report.removedItemKeys.push(k); continue; }
                    dst[k as ItemType] = num((src as Record<string, unknown>)[k], 0, report);
                }
            }
        }
        const boostsSrc = Array.isArray(b.boosts) ? b.boosts : [];
        const boosts = boostsSrc.map((x) => {
            if (x === null) return null;
            if (typeof x === 'string' && BOOST_SET.has(x)) return x as BoostType;
            report.clearedBoosts++;
            return null;
        });
        let slots = Array.isArray(b.slots) ? (b.slots as Record<string, unknown>[]).map((sl) => {
            const item = typeof sl.item === 'string' && ITEM_SET.has(sl.item) ? (sl.item as ItemType) : null;
            const filter = typeof sl.filter === 'string' && ITEM_SET.has(sl.filter) ? (sl.filter as ItemType) : null;
            if (sl.item && !item) report.clearedSlots++;
            return { item, filter, n: item ? num(sl.n, 0, report) : 0 };
        }) : undefined;
        if (isStorage(type as never) && (!slots || slots.length === 0)) slots = emptySlots(type as never);
        buildings.push({ ...b, input, output, boosts, slots });
    }

    const techsSrc = Array.isArray(s.techs) ? s.techs : [];
    const techs: string[] = [];
    for (const t of techsSrc) {
        if (typeof t === 'string' && TECH_BY_ID[t as never]) techs.push(t);
        else report.removedTechs.push(String(t));
    }
    const researchRaw = s.research as Record<string, unknown> | null | undefined;
    const research = researchRaw && typeof researchRaw.id === 'string' && TECH_BY_ID[researchRaw.id as never] ? researchRaw : null;
    if (researchRaw && !research) report.removedTechs.push(String(researchRaw.id));

    const cleanFlow = (src: unknown): Record<string, Record<string, unknown>> => {
        const out: Record<string, Record<string, unknown>> = {};
        if (!src || typeof src !== 'object') return out;
        for (const k of Object.keys(src as Record<string, unknown>)) {
            const f = { ...(src as Record<string, Record<string, unknown>>)[k] };
            if (f.item && !ITEM_SET.has(String(f.item))) { f.item = null; report.clearedCargo++; }
            if (f.filter && !ITEM_SET.has(String(f.filter))) { f.filter = null; report.clearedCargo++; }
            if (f.outFilters && typeof f.outFilters === 'object') {
                const of: Record<string, unknown> = { ...(f.outFilters as Record<string, unknown>) };
                for (const t of Object.keys(of)) {
                    if (of[t] && !ITEM_SET.has(String(of[t]))) { of[t] = null; report.clearedCargo++; }
                }
                f.outFilters = of;
            }
            out[k] = f;
        }
        return out;
    };

    const base = emptySkills();
    const skillsSrc = (s.skills ?? {}) as Record<string, unknown>;
    const skills = { ...base } as Record<string, number>;
    for (const k of Object.keys(base)) skills[k] = num(skillsSrc[k], 0, report);

    useGameStore.setState({
        inventory, market, buildings, techs, research, skills,
        belts: cleanFlow(s.belts), splitters: cleanFlow(s.splitters), tunnels: cleanFlow(s.tunnels),
        tunnelDraft: null,
        stats: { ...rawStats, produced, spentUpkeep: num(rawStats.spentUpkeep, 0, report) },
        money: num(s.money, 3000, report),
        xp: num(s.xp, 0, report),
        level: Math.max(1, num(s.level, 1, report)),
        energy: num(s.energy, 30, report),
        lastUpkeepAt: num(s.lastUpkeepAt, Date.now(), report),
    } as never);

    report.removedItemKeys = Array.from(new Set(report.removedItemKeys));
    last = report;
    return report;
}