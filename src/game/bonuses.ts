import type { Building, BuildingType, Skills, TechId } from './types';
import { RENEWABLE_GENERATORS, FUEL_GENERATORS, SCIENCE, AURA, STORAGE, SLOT_CAP, ITEMS } from './config';
import { techEffects } from './techs';
import { isBuilt } from './buildings';

export interface Bonuses {
    prod: number;
    belt: number;
    robot: number;
    sell: number;
    regen: number;
    research: number;
    energyCap: number;
    robotMax: number;
    carry: number;
    hpDelta: number;
    dropBonus: number;
    income: number;
    buildDiscount: number;
    expandDiscount: number;
    slotCap: number;
    spread: number;
    xp: number;
    questReward: number;
    energyCostMul: number;
    towerSpeed: number;
    hitMs: number;
}

const FURNACE_FAMILY: BuildingType[] = ['furnace', 'megafurnace', 'bakery'];
const SMELTER_FAMILY: BuildingType[] = ['smelter', 'steel_mill'];
const LAB_FAMILY: BuildingType[] = ['lab', 'nanotech_lab', 'electronics_factory'];

export function familySpeed(type: BuildingType, s: Skills): number {
    if (FURNACE_FAMILY.includes(type)) return 1 + (s.furnace_master ?? 0) * 0.08;
    if (SMELTER_FAMILY.includes(type)) return 1 + (s.smelter_master ?? 0) * 0.08;
    if (LAB_FAMILY.includes(type)) return 1 + (s.lab_master ?? 0) * 0.08;
    return 1;
}

export function computeBonuses(
    buildings: Building[],
    techs: TechId[],
    skills: Skills,
    now: number,
): Bonuses {
    const t = techEffects(techs);

    let genCap = 0;
    let genRate = 0;
    let science = 0;
    let aProd = 0;
    let aBelt = 0;
    let aRobot = 0;
    let aSell = 0;
    let aRegen = 0;
    let aRobotMax = 0;
    let aIncome = 0;
    let storageEnergy = 0;

    for (const b of buildings) {
        if (!isBuilt(b)) continue;
        const r = RENEWABLE_GENERATORS[b.type];
        if (r) { genCap += r.cap; genRate += r.rate; }

        const f = FUEL_GENERATORS[b.type];
        if (f) { genCap += f.cap; genRate += f.rate; } // Потенциальный бонус для UI
        const sc = SCIENCE[b.type];
        if (sc) science += sc;
        const au = AURA[b.type];
        if (au) {
            aProd += au.prod ?? 0;
            aBelt += au.belt ?? 0;
            aRobot += au.robot ?? 0;
            aSell += au.sell ?? 0;
            aRegen += au.regen ?? 0;
            aRobotMax += au.robotMax ?? 0;
            aIncome += au.income ?? 0;
        }
        const st = STORAGE[b.type];
        if (st) storageEnergy += st.energy;
    }

    const craft = 1 + (skills.craft_speed ?? 0) * 0.05 + (skills.auto_boost ?? 0) * 0.05 + (skills.overclock ?? 0) * 0.06;
    const beltS = 1 + (skills.belt_speed ?? 0) * 0.05 + (skills.belt_capacity ?? 0) * 0.04;
    const robotS = 1 + (skills.robot_speed ?? 0) * 0.05 + (skills.pathfinding ?? 0) * 0.03 + (skills.logistics_master ?? 0) * 0.06;
    const sellS = 1 + (skills.trade ?? 0) * 0.04 + (skills.market_insight ?? 0) * 0.02
        + (skills.tax_free ?? 0) * 0.03 + (skills.export_master ?? 0) * 0.05;
    const researchS = 1 + (skills.research_speed ?? 0) * 0.1 + (skills.discovery ?? 0) * 0.05;

    return {
        prod: t.prodSpeed * craft * (1 + aProd),
        belt: t.beltSpeed * beltS * (1 + aBelt),
        robot: t.robotSpeed * robotS * (1 + aRobot),
        sell: t.sellMul * sellS * (1 + aSell),
        regen: t.energyRegenMul * (1 + genRate + aRegen),
        research: t.researchSpeed * researchS * (1 + science),
        energyCap: 10 + t.maxEnergyBonus + storageEnergy + genCap,
        robotMax: t.robotMaxBonus + aRobotMax + Math.floor((skills.robot_count ?? 0) / 3) + (skills.guard_robots ?? 0),
        carry: t.carryBonus + Math.floor((skills.carry_capacity ?? 0) / 2),
        hpDelta: t.hpDelta,
        dropBonus: t.dropBonus + Math.floor((skills.yield_boost ?? 0) / 3) + Math.floor((skills.trap_master ?? 0) / 4),
        income: t.income + aIncome + (skills.investment ?? 0),
        buildDiscount: Math.min(0.65, t.buildDiscount + (skills.blueprint ?? 0) * 0.03 + (skills.wall_master ?? 0) * 0.04),
        expandDiscount: Math.min(0.65, t.expandDiscount + (skills.island_tycoon ?? 0) * 0.05),
        slotCap: SLOT_CAP + t.slotBonus + (skills.storage_eff ?? 0) * 10,
        spread: Math.max(1.01, t.spread - (skills.haggle ?? 0) * 0.015 - (skills.bulk_buy ?? 0) * 0.01),
        xp: 1 + (skills.xp_boost ?? 0) * 0.1,
        questReward: 1 + (skills.quest_reward ?? 0) * 0.1,
        energyCostMul: Math.max(0.4, 1 - (skills.energy_eff ?? 0) * 0.03),
        towerSpeed: 1 + (skills.defense ?? 0) * 0.08 + (skills.alertness ?? 0) * 0.06,
        hitMs: Math.max(180, 480 * (1 - (skills.mining_speed ?? 0) * 0.06)),
    };
}

export function buildingRole(type: BuildingType): string {
    if (RENEWABLE_GENERATORS[type]) return 'Возобновляемый генератор';
    if (FUEL_GENERATORS[type]) return 'Топливный генератор';
    if (SCIENCE[type]) return 'Наука';
    if (STORAGE[type]) return 'Хранилище';
    if (AURA[type]) return 'Аура';
    if (type === 'tower') return 'Автодобыча';
    if (type === 'wall') return 'Преграда';
    return 'Производство';
}

export function roleSummary(type: BuildingType, slotCap: number): string {
    const r = RENEWABLE_GENERATORS[type];
    if (r) return '⚡+' + r.cap + ' ёмкость · реген +' + Math.round(r.rate * 100) + '%';

    const f = FUEL_GENERATORS[type];
    if (f) return '⚡+' + f.cap + ' ёмкость · реген +' + Math.round(f.rate * 100) + '% · ' + f.amount + ITEMS[f.fuel].icon + '/' + (f.intervalMs / 1000) + 'с';

    const sc = SCIENCE[type];
    if (sc) return '🔬 исследования +' + Math.round(sc * 100) + '%';

    const st = STORAGE[type];
    if (st) return st.slots + ' ячеек × ' + slotCap + ' · ⚡+' + st.energy;

    const au = AURA[type];
    if (au) {
        const parts: string[] = [];
        if (au.prod) parts.push('цеха +' + Math.round(au.prod * 100) + '%');
        if (au.belt) parts.push('ленты +' + Math.round(au.belt * 100) + '%');
        if (au.robot) parts.push('роботы +' + Math.round(au.robot * 100) + '%');
        if (au.sell) parts.push('выручка +' + Math.round(au.sell * 100) + '%');
        if (au.regen) parts.push('реген +' + Math.round(au.regen * 100) + '%');
        if (au.robotMax) parts.push('+' + au.robotMax + ' робота');
        if (au.income) parts.push('+' + au.income + ' 💰/мин');
        return parts.join(' · ');
    }

    if (type === 'tower') return '🗼 сама бьёт узлы в радиусе 5';
    if (type === 'wall') return '🧱 дешёвая преграда для пути';
    return '';
}