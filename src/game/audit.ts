import type { BuildingType, ItemType, ResourceType, TechId } from './types';
import {
    ITEMS, ALL_ITEMS, RECIPES, BUILDINGS, RESOURCE_TYPES, STORAGE, TOWERS,
    RENEWABLE_GENERATORS, FUEL_GENERATORS, SCIENCE, AURA, BOOST_TYPES, MARKET_SPREAD, SKILL_META,
} from './config';
import { TECHS, TECH_BY_ID, buildingTech } from './techs';
import { extraCost } from './buildingCosts';
import { BUILDING_CATEGORY_MAP } from './buildingCategories';
import { SKILLS } from './skillCategories';
import type { SanitizeReport } from '../state/sanitize';

export type Severity = 'error' | 'warn' | 'info' | 'ok';
export type AuditGroup = 'chains' | 'margin' | 'reach' | 'tech' | 'coverage' | 'save';

export interface Finding {
    id: string;
    group: AuditGroup;
    severity: Severity;
    title: string;
    detail: string;
}

export interface ChainRow {
    item: ItemType;
    producers: BuildingType[];
    fromNodes: boolean;
    consumers: string[];
    craftCost: number;
    sell: number;
    buy: number;
    margin: number;
    marginPct: number;
    reachable: boolean;
}

export interface AuditReport {
    findings: Finding[];
    chains: ChainRow[];
    counts: Record<Severity, number>;
    reachableItems: ItemType[];
    lockedBuildings: BuildingType[];
    lockedTechs: TechId[];
    totals: { items: number; buildings: number; techs: number; skills: number; recipes: number };
}

export const GROUP_META: Record<AuditGroup, { name: string; icon: string }> = {
    chains: { name: 'Цепочки', icon: '🔗' },
    margin: { name: 'Маржа', icon: '⚖' },
    reach: { name: 'Достижимость', icon: '🧭' },
    tech: { name: 'Наука', icon: '🔬' },
    coverage: { name: 'Покрытие', icon: '🧩' },
    save: { name: 'Сейв', icon: '💾' },
};

export const SEVERITY_META: Record<Severity, { name: string; color: string; icon: string }> = {
    error: { name: 'Ошибка', color: '#ff5a5a', icon: '⛔' },
    warn: { name: 'Внимание', color: '#f6ad55', icon: '⚠' },
    info: { name: 'Заметка', color: '#63b3ed', icon: 'ℹ' },
    ok: { name: 'Порядок', color: '#7ef0b2', icon: '✓' },
};

function producersOf(item: ItemType): BuildingType[] {
    const out: BuildingType[] = [];
    for (const t of Object.keys(RECIPES) as BuildingType[]) {
        const r = RECIPES[t];
        if (r && (r.out[item] ?? 0) > 0) out.push(t);
    }
    return out;
}

function consumersOf(item: ItemType): string[] {
    const out: string[] = [];
    for (const t of Object.keys(RECIPES) as BuildingType[]) {
        const r = RECIPES[t];
        if (r && (r.in[item] ?? 0) > 0) out.push(BUILDINGS[t].icon + ' ' + BUILDINGS[t].name);
    }
    for (const t of Object.keys(FUEL_GENERATORS) as BuildingType[]) {
        const f = FUEL_GENERATORS[t];
        if (f && f.fuel === item) out.push(BUILDINGS[t].icon + ' ' + BUILDINGS[t].name + ' (топливо)');
    }
    for (const t of Object.keys(TOWERS) as BuildingType[]) {
        if (item === 'ammo') out.push(BUILDINGS[t].icon + ' ' + BUILDINGS[t].name + ' (боезапас)');
    }
    if ((BOOST_TYPES as string[]).includes(item)) out.push('🧩 Буст-ячейки зданий');
    for (const t of Object.keys(BUILDINGS) as BuildingType[]) {
        const ec = extraCost(t);
        if (item === 'frame' && ec.frame) out.push(BUILDINGS[t].icon + ' ' + BUILDINGS[t].name + ' (стройка)');
        if (item === 'glue' && ec.glue) out.push(BUILDINGS[t].icon + ' ' + BUILDINGS[t].name + ' (стройка)');
        if (item === 'tools' && ec.tools) out.push(BUILDINGS[t].icon + ' ' + BUILDINGS[t].name + ' (стройка)');
    }
    for (const t of TECHS) {
        if ((t.cost[item] ?? 0) > 0) out.push(t.icon + ' ' + t.name + ' (наука)');
    }
    return Array.from(new Set(out));
}

function reachability() {
    const items = new Set<ItemType>(RESOURCE_TYPES as ItemType[]);
    const built = new Set<BuildingType>();
    const done = new Set<TechId>();

    for (let pass = 0; pass < 80; pass++) {
        let grew = false;

        for (const t of Object.keys(BUILDINGS) as BuildingType[]) {
            if (built.has(t)) continue;
            const gate = buildingTech(t);
            if (gate && !done.has(gate)) continue;
            const ec = extraCost(t);
            if (ec.frame && !items.has('frame')) continue;
            if (ec.glue && !items.has('glue')) continue;
            if (ec.tools && !items.has('tools')) continue;
            built.add(t);
            grew = true;
        }

        for (const t of built) {
            const r = RECIPES[t];
            if (!r) continue;
            const ok = (Object.keys(r.in) as ItemType[]).every((k) => items.has(k));
            if (!ok) continue;
            for (const k of Object.keys(r.out) as ItemType[]) {
                if (!items.has(k)) { items.add(k); grew = true; }
            }
        }

        for (const t of TECHS) {
            if (done.has(t.id)) continue;
            if (!t.req.every((r) => done.has(r))) continue;
            if (!(Object.keys(t.cost) as ItemType[]).every((k) => items.has(k))) continue;
            done.add(t.id);
            grew = true;
        }

        if (!grew) break;
    }
    return { items, built, done };
}

function craftCosts(reachable: Set<ItemType>): Record<ItemType, number> {
    const cost = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) cost[it] = Infinity;
    for (const it of RESOURCE_TYPES as ResourceType[]) cost[it] = ITEMS[it].basePrice * MARKET_SPREAD;
    for (const it of ALL_ITEMS) {
        if ((BOOST_TYPES as string[]).includes(it) && producersOf(it).length === 0) {
            cost[it] = ITEMS[it].basePrice * MARKET_SPREAD;
        }
    }

    for (let pass = 0; pass < 40; pass++) {
        let grew = false;
        for (const t of Object.keys(RECIPES) as BuildingType[]) {
            const r = RECIPES[t];
            if (!r) continue;
            const ins = Object.keys(r.in) as ItemType[];
            if (!ins.every((k) => Number.isFinite(cost[k]))) continue;
            let sum = 0;
            for (const k of ins) sum += cost[k] * (r.in[k] ?? 0);
            for (const k of Object.keys(r.out) as ItemType[]) {
                const per = sum / Math.max(1, r.out[k] ?? 1);
                if (per < cost[k]) { cost[k] = per; grew = true; }
            }
        }
        if (!grew) break;
    }
    for (const it of ALL_ITEMS) {
        if (!Number.isFinite(cost[it])) cost[it] = reachable.has(it) ? ITEMS[it].basePrice * MARKET_SPREAD : NaN;
    }
    return cost;
}

export function runAudit(save?: SanitizeReport): AuditReport {
    const findings: Finding[] = [];
    const reach = reachability();
    const cost = craftCosts(reach.items);
    const chains: ChainRow[] = [];

    for (const it of ALL_ITEMS) {
        const producers = producersOf(it);
        const fromNodes = (RESOURCE_TYPES as string[]).includes(it);
        const consumers = consumersOf(it);
        const sell = ITEMS[it].basePrice;
        const buy = Math.round(sell * MARKET_SPREAD);
        const cc = cost[it];
        const margin = Number.isFinite(cc) ? sell - cc : NaN;
        const marginPct = Number.isFinite(cc) && cc > 0 ? (margin / cc) * 100 : NaN;
        const reachable = reach.items.has(it);

        chains.push({ item: it, producers, fromNodes, consumers, craftCost: cc, sell, buy, margin, marginPct, reachable });

        if (!reachable) {
            findings.push({
                id: 'reach-item-' + it, group: 'reach', severity: 'error',
                title: ITEMS[it].icon + ' ' + ITEMS[it].name + ' недостижим',
                detail: 'Ни одна цепочка от стартовых ресурсов не приводит к этому товару. Проверь рецепт и тех-замок производителя.',
            });
        }
        if (producers.length === 0 && !fromNodes && !(BOOST_TYPES as string[]).includes(it)) {
            findings.push({
                id: 'nopro-' + it, group: 'chains', severity: 'error',
                title: ITEMS[it].icon + ' ' + ITEMS[it].name + ': нет производителя',
                detail: 'Товар есть в обороте, но ни одно здание его не выпускает.',
            });
        }
        if (consumers.length === 0) {
            findings.push({
                id: 'dead-' + it, group: 'chains', severity: 'warn',
                title: ITEMS[it].icon + ' ' + ITEMS[it].name + ': тупик',
                detail: 'Никто не потребляет товар — его можно только продать. Добавь потребителя или сними с производства.',
            });
        }
        if (Number.isFinite(margin) && margin < 0) {
            findings.push({
                id: 'neg-' + it, group: 'margin', severity: 'error',
                title: ITEMS[it].icon + ' ' + ITEMS[it].name + ': убыток ' + margin.toFixed(1) + ' 💰',
                detail: 'Себестоимость ' + cc.toFixed(1) + ' выше цены продажи ' + sell + '. Подними цену или удешевь рецепт.',
            });
        } else if (Number.isFinite(marginPct) && marginPct < 15 && producers.length > 0) {
            findings.push({
                id: 'thin-' + it, group: 'margin', severity: 'warn',
                title: ITEMS[it].icon + ' ' + ITEMS[it].name + ': маржа ' + marginPct.toFixed(0) + '%',
                detail: 'Переработка почти не добавляет стоимости: себестоимость ' + cc.toFixed(1) + ', продажа ' + sell + '.',
            });
        }
    }

    const seenSlot = new Map<string, TechId>();
    for (const t of TECHS) {
        if (!TECH_BY_ID[t.id]) {
            findings.push({ id: 'tech-unknown-' + t.id, group: 'tech', severity: 'error', title: 'Неизвестная технология ' + t.id, detail: 'Нет записи в TECH_BY_ID.' });
        }
        const slotKey = t.tier + ':' + t.slot;
        const dup = seenSlot.get(slotKey);
        if (dup) {
            findings.push({
                id: 'tech-slot-' + slotKey, group: 'tech', severity: 'error',
                title: 'Коллизия ячеек дерева: ' + slotKey,
                detail: TECH_BY_ID[dup].name + ' и ' + t.name + ' занимают одну позицию — узлы наложатся друг на друга.',
            });
        } else seenSlot.set(slotKey, t.id);

        for (const r of t.req) {
            if (!TECH_BY_ID[r]) {
                findings.push({ id: 'tech-req-' + t.id + '-' + r, group: 'tech', severity: 'error', title: t.name + ': неизвестное требование ' + r, detail: 'Технология никогда не откроется.' });
            }
        }
        for (const k of Object.keys(t.cost) as ItemType[]) {
            if (!ITEMS[k]) {
                findings.push({ id: 'tech-cost-' + t.id + '-' + k, group: 'tech', severity: 'error', title: t.name + ': неизвестный материал ' + k, detail: 'Материал удалён из игры — исследование невозможно оплатить.' });
            } else if (!reach.items.has(k)) {
                findings.push({ id: 'tech-cost-reach-' + t.id + '-' + k, group: 'tech', severity: 'error', title: t.name + ': материал недостижим', detail: ITEMS[k].icon + ' ' + ITEMS[k].name + ' нельзя получить ни одной цепочкой.' });
            }
        }
        if (!reach.done.has(t.id)) {
            findings.push({
                id: 'tech-lock-' + t.id, group: 'reach', severity: 'error',
                title: t.icon + ' ' + t.name + ' не изучается',
                detail: 'Не выполняются требования или не хватает достижимых материалов: ' + (Object.keys(t.cost) as ItemType[]).map((k) => ITEMS[k].icon + t.cost[k]).join(' '),
            });
        }
    }

    for (const t of Object.keys(BUILDINGS) as BuildingType[]) {
        if (!BUILDING_CATEGORY_MAP[t]) {
            findings.push({ id: 'cat-' + t, group: 'coverage', severity: 'error', title: BUILDINGS[t].name + ': нет категории', detail: 'Здание не попадёт ни в одну вкладку стройки.' });
        }
        const gate = buildingTech(t);
        if (gate && !TECH_BY_ID[gate]) {
            findings.push({ id: 'gate-' + t, group: 'coverage', severity: 'error', title: BUILDINGS[t].name + ': замок на неизвестную технологию', detail: String(gate) });
        }
        const hasRole = RECIPES[t] || STORAGE[t] || RENEWABLE_GENERATORS[t] || FUEL_GENERATORS[t]
            || SCIENCE[t] || AURA[t] || TOWERS[t] || t === 'wall';
        if (!hasRole) {
            findings.push({ id: 'role-' + t, group: 'coverage', severity: 'warn', title: BUILDINGS[t].name + ': нет роли', detail: 'Здание строится, но ничего не делает.' });
        }
        if (!reach.built.has(t)) {
            findings.push({
                id: 'reach-bld-' + t, group: 'reach', severity: 'error',
                title: BUILDINGS[t].icon + ' ' + BUILDINGS[t].name + ' не построить',
                detail: 'Замок ' + (gate ? TECH_BY_ID[gate].name : '—') + ' или доп. материалы недостижимы: ' + (extraCostLabelSafe(t) || 'нет'),
            });
        }
        const ec = extraCost(t);
        const r = RECIPES[t];
        if (r) {
            for (const k of Object.keys(r.out) as ItemType[]) {
                if (k === 'frame' && ec.frame > 0) {
                    findings.push({ id: 'loop-frame-' + t, group: 'reach', severity: 'error', title: BUILDINGS[t].name + ': каркасы для каркасов', detail: 'Производитель каркасов требует каркасы — первый получить невозможно.' });
                }
                if (k === 'glue' && ec.glue > 0) {
                    findings.push({ id: 'loop-glue-' + t, group: 'reach', severity: 'error', title: BUILDINGS[t].name + ': клей для клея', detail: 'Производитель клея требует клей.' });
                }
                if (k === 'tools' && ec.tools > 0) {
                    findings.push({ id: 'loop-tools-' + t, group: 'reach', severity: 'error', title: BUILDINGS[t].name + ': инструменты для инструментов', detail: 'Производитель инструментов требует инструменты.' });
                }
            }
            for (const k of Object.keys(r.in) as ItemType[]) {
                if (!ITEMS[k]) findings.push({ id: 'rec-in-' + t + '-' + k, group: 'coverage', severity: 'error', title: BUILDINGS[t].name + ': неизвестный вход ' + k, detail: 'Рецепт ссылается на удалённый материал.' });
            }
            for (const k of Object.keys(r.out) as ItemType[]) {
                if (!ITEMS[k]) findings.push({ id: 'rec-out-' + t + '-' + k, group: 'coverage', severity: 'error', title: BUILDINGS[t].name + ': неизвестный выход ' + k, detail: 'Рецепт производит удалённый материал.' });
            }
        }
    }

    const skillKeys = new Set(SKILLS.map((s) => s.key));
    for (const k of Object.keys(SKILL_META) as (keyof typeof SKILL_META)[]) {
        if (!skillKeys.has(k)) {
            findings.push({ id: 'skill-' + k, group: 'coverage', severity: 'warn', title: 'Навык без карточки: ' + SKILL_META[k].name, detail: 'Есть в SKILL_META, но отсутствует в списке навыков — вложить очки нельзя.' });
        }
    }

    if (save) {
        const dirty = save.removedItemKeys.length + save.removedBuildings + save.removedTechs.length
            + save.clearedCargo + save.clearedSlots + save.clearedBoosts + save.fixedNumbers;
        if (dirty > 0) {
            findings.push({
                id: 'save-clean', group: 'save', severity: 'info',
                title: 'Сейв очищен: ' + dirty + ' правок',
                detail: [
                    save.removedItemKeys.length ? 'устаревшие материалы: ' + save.removedItemKeys.join(', ') : '',
                    save.removedBuildings ? 'удалено зданий: ' + save.removedBuildings : '',
                    save.removedTechs.length ? 'удалено технологий: ' + save.removedTechs.join(', ') : '',
                    save.clearedCargo ? 'очищено грузов на лентах: ' + save.clearedCargo : '',
                    save.clearedSlots ? 'очищено ячеек склада: ' + save.clearedSlots : '',
                    save.clearedBoosts ? 'снято несовместимых бустов: ' + save.clearedBoosts : '',
                    save.fixedNumbers ? 'исправлено чисел: ' + save.fixedNumbers : '',
                ].filter(Boolean).join(' · '),
            });
        } else {
            findings.push({ id: 'save-ok', group: 'save', severity: 'ok', title: 'Сейв согласован с данными игры', detail: 'Устаревших материалов, зданий и технологий не найдено.' });
        }
    }

    const counts: Record<Severity, number> = { error: 0, warn: 0, info: 0, ok: 0 };
    for (const f of findings) counts[f.severity]++;
    if (counts.error === 0) {
        findings.unshift({
            id: 'all-clear', group: 'chains', severity: 'ok',
            title: 'Все цепочки замкнуты и достижимы',
            detail: 'Каждый товар производится и потребляется, маржа положительна, все здания и технологии открываются от стартовых ресурсов.',
        });
        counts.ok++;
    }

    return {
        findings,
        chains,
        counts,
        reachableItems: Array.from(reach.items),
        lockedBuildings: (Object.keys(BUILDINGS) as BuildingType[]).filter((t) => !reach.built.has(t)),
        lockedTechs: TECHS.filter((t) => !reach.done.has(t.id)).map((t) => t.id),
        totals: {
            items: ALL_ITEMS.length,
            buildings: Object.keys(BUILDINGS).length,
            techs: TECHS.length,
            skills: SKILLS.length,
            recipes: Object.keys(RECIPES).length,
        },
    };
}

function extraCostLabelSafe(t: BuildingType): string {
    const c = extraCost(t);
    const p: string[] = [];
    if (c.frame) p.push(c.frame + '🔲');
    if (c.glue) p.push(c.glue + '🩹');
    if (c.tools) p.push(c.tools + '🛠️');
    return p.join(' ');
}