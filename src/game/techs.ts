import type { BuildingType, ItemType, Tech, TechId } from './types';
import { MARKET_SPREAD, BELT } from './config';

export const TECHS: Tech[] = [
    {
        id: 'logging', name: 'Лесозаготовка', icon: '🪚', tier: 0, slot: 0, req: [],
        money: 250, cost: { wood: 25 }, ms: 30000,
        desc: 'Пилы и распиловка: дерево перестаёт быть просто сырьём.',
        effects: ['Открывает 🪚 Лесопилку', 'Доски 🪵 — новый товар'],
    },
    {
        id: 'masonry', name: 'Каменная кладка', icon: '🧱', tier: 0, slot: 1, req: [],
        money: 300, cost: { stone: 30, brick: 10 }, ms: 35000,
        desc: 'Раствор и кладка позволяют строить хранилища в несколько ярусов.',
        effects: ['Открывает 🏬 Депо (9 ячеек)'],
    },
    {
        id: 'hydraulics', name: 'Гидравлика', icon: '💧', tier: 0, slot: 2, req: [],
        money: 280, cost: { water: 20, food: 15 }, ms: 30000,
        desc: 'Водяные колёса дают фабрике дешёвую энергию.',
        effects: ['Реген энергии быстрее на 25%', '+5 к максимуму энергии'],
    },
    {
        id: 'glassmaking', name: 'Стеклоделие', icon: '🔷', tier: 1, slot: 0, req: ['logging', 'masonry'],
        money: 500, cost: { brick: 25, plank: 20 }, ms: 60000,
        desc: 'Высокотемпературные печи плавят камень в прозрачное стекло.',
        effects: ['Открывает 🔷 Стекольню', 'Стекло — новый товар'],
    },
    {
        id: 'mechanics', name: 'Механика', icon: '⚙️', tier: 1, slot: 1, req: ['logging'],
        money: 600, cost: { ingot: 20, plank: 15 }, ms: 65000,
        desc: 'Передачи и подшипники ускоряют каждый станок на острове.',
        effects: ['+20% скорость всего производства'],
    },
    {
        id: 'logistics1', name: 'Логистика I', icon: '🤖', tier: 1, slot: 2, req: ['masonry'],
        money: 550, cost: { brick: 15, ingot: 10 }, ms: 60000,
        desc: 'Маршруты, очереди и диспетчеризация роботов.',
        effects: ['+2 к лимиту роботов каждого типа', '+25% скорость лент'],
    },
    {
        id: 'electronics', name: 'Электроника', icon: '💠', tier: 2, slot: 0, req: ['glassmaking', 'mechanics'],
        money: 900, cost: { glass: 20, ingot: 20 }, ms: 90000,
        desc: 'Стекло и металл становятся основой для микросхем.',
        effects: ['Открывает ⚗️ Лабораторию', 'Микросхемы 💠 — новый товар'],
    },
    {
        id: 'geology', name: 'Геология', icon: '⛏️', tier: 2, slot: 1, req: ['glassmaking'],
        money: 800, cost: { stone: 30, glass: 20 }, ms: 85000,
        desc: 'Ты знаешь, где трещина в породе — и бьёшь именно туда.',
        effects: ['−1 удар до разрушения узла', '+1 ресурс с каждого узла'],
    },
    {
        id: 'trade1', name: 'Торговые пути', icon: '💰', tier: 2, slot: 2, req: ['logistics1'],
        money: 850, cost: { plank: 25, glass: 15 }, ms: 85000,
        desc: 'Свои караваны вместо посредников на рынке.',
        effects: ['+12% выручка на рынке', 'Спред покупки 1.15 → 1.08'],
    },
    {
        id: 'automation', name: 'Автоматизация', icon: '🔗', tier: 3, slot: 0, req: ['electronics', 'logistics1'],
        money: 1400, cost: { circuit: 15, ingot: 25 }, ms: 140000,
        desc: 'Фабрика перестаёт нуждаться в человеке.',
        effects: ['+30% скорость лент', '+2 носильщика к лимиту', '+2 к грузу носильщика'],
    },
    {
        id: 'industry', name: 'Индустриализация', icon: '🏭', tier: 3, slot: 1, req: ['electronics', 'geology'],
        money: 1600, cost: { circuit: 30, brick: 30 }, ms: 150000,
        desc: 'Пар, конвейер и стандарт: масштаб вместо ремесла.',
        effects: ['+25% скорость производства', '+10 к максимуму энергии'],
    },
    {
        id: 'megaproject', name: 'Мегапроект', icon: '🏆', tier: 3, slot: 2, req: ['automation', 'industry', 'trade1'],
        money: 2500, cost: { circuit: 50, ingot: 40, brick: 40 }, ms: 180000,
        desc: 'Венец инженерной мысли острова. Империя достроена.',
        effects: ['+50% выручка на рынке', '🏆 Финальная технология'],
    },
];

export const TECH_BY_ID: Record<TechId, Tech> = TECHS.reduce((acc, t) => {
    acc[t.id] = t;
    return acc;
}, {} as Record<TechId, Tech>);

export const TIER_META = [
    { name: 'I · Основы', color: '#f6ad55', glow: 'rgba(246,173,85,0.35)' },
    { name: 'II · Ремесло', color: '#4fd1c5', glow: 'rgba(79,209,197,0.35)' },
    { name: 'III · Наука', color: '#63b3ed', glow: 'rgba(99,179,237,0.35)' },
    { name: 'IV · Индустрия', color: '#ff5ea8', glow: 'rgba(255,94,168,0.35)' },
];

const BUILDING_TECH: Partial<Record<BuildingType, TechId>> = {
    sawmill: 'logging',
    store9: 'masonry',
    glassworks: 'glassmaking',
    lab: 'electronics',
};

export function buildingTech(type: BuildingType): TechId | null {
    return BUILDING_TECH[type] ?? null;
}

export interface TechEffects {
    prodSpeed: number;
    beltSpeed: number;
    energyRegenMul: number;
    maxEnergyBonus: number;
    sellMul: number;
    spread: number;
    robotMaxBonus: number;
    carryBonus: number;
    hpDelta: number;
    dropBonus: number;
}

export function techEffects(done: TechId[]): TechEffects {
    const has = (id: TechId) => done.includes(id);
    return {
        prodSpeed: (has('mechanics') ? 1.2 : 1) * (has('industry') ? 1.25 : 1),
        beltSpeed: (has('logistics1') ? 1.25 : 1) * (has('automation') ? 1.3 : 1),
        energyRegenMul: has('hydraulics') ? 0.75 : 1,
        maxEnergyBonus: (has('hydraulics') ? 5 : 0) + (has('industry') ? 10 : 0),
        sellMul: (has('trade1') ? 1.12 : 1) * (has('megaproject') ? 1.5 : 1),
        spread: has('trade1') ? 1.08 : MARKET_SPREAD,
        robotMaxBonus: (has('logistics1') ? 2 : 0) + (has('automation') ? 2 : 0),
        carryBonus: has('automation') ? 2 : 0,
        hpDelta: has('geology') ? -1 : 0,
        dropBonus: has('geology') ? 1 : 0,
    };
}

export function beltTickMs(done: TechId[]): number {
    return BELT.tickMs / techEffects(done).beltSpeed;
}

export function techReady(id: TechId, done: TechId[]): boolean {
    const t = TECH_BY_ID[id];
    return t.req.every((r) => done.includes(r));
}

export function techCostItems(t: Tech): ItemType[] {
    return Object.keys(t.cost) as ItemType[];
}