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
    // ===== ЭПОХА КАМНЯ (3 новых) =====
    {
        id: 'fire', name: 'Огонь', icon: '🔥', tier: 0, slot: 3, req: [], money: 200, cost: { wood: 15 }, ms: 25000,
        desc: 'Контроль огня открывает путь к металлургии', effects: ['+10% скорость добычи']
    },
    {
        id: 'pottery', name: 'Гончарство', icon: '🏺', tier: 0, slot: 4, req: [], money: 220, cost: { stone: 20 }, ms: 28000,
        desc: 'Глиняная посуда для хранения', effects: ['+1 слот в складах']
    },
    {
        id: 'agriculture', name: 'Земледелие', icon: '🌾', tier: 0, slot: 5, req: ['fire'], money: 300, cost: { food: 20, water: 10 }, ms: 35000,
        desc: 'Еда восстанавливает энергию быстрее', effects: ['+25% регенерация энергии']
    },

    // ===== ЭПОХА БРОНЗЫ (4 новых) =====
    {
        id: 'bronze_work', name: 'Бронзовое дело', icon: '🥉', tier: 1, slot: 3, req: ['logging'], money: 550, cost: { iron: 15, stone: 20 }, ms: 60000,
        desc: 'Сплавы прочнее камня', effects: ['+15% урон по узлам']
    },
    {
        id: 'wheel', name: 'Колесо', icon: '🛞', tier: 1, slot: 4, req: ['masonry'], money: 600, cost: { wood: 30, plank: 10 }, ms: 65000,
        desc: 'Транспорт становится быстрее', effects: ['+20% скорость роботов']
    },
    {
        id: 'writing', name: 'Письменность', icon: '📜', tier: 1, slot: 5, req: ['pottery'], money: 500, cost: { food: 15 }, ms: 55000,
        desc: 'Записи ускоряют науку', effects: ['+15% скорость исследований']
    },
    {
        id: 'sailing', name: 'Мореплавание', icon: '⛵', tier: 1, slot: 6, req: ['hydraulics', 'wheel'], money: 700, cost: { plank: 25, water: 20 }, ms: 75000,
        desc: 'Открывает путь к другим островам', effects: ['Открывает Архипелаг']
    },

    // ===== ЭПОХА ЖЕЛЕЗА (4 новых) =====
    {
        id: 'iron_work', name: 'Кузнечное дело', icon: '⚒️', tier: 2, slot: 3, req: ['bronze_work'], money: 900, cost: { iron: 30, brick: 20 }, ms: 90000,
        desc: 'Железо прочнее бронзы', effects: ['+25% скорость производства']
    },
    {
        id: 'construction', name: 'Архитектура', icon: '🏛️', tier: 2, slot: 4, req: ['masonry', 'iron_work'], money: 1000, cost: { brick: 40, plank: 20 }, ms: 95000,
        desc: 'Большие и прочные здания', effects: ['-20% стоимость зданий']
    },
    {
        id: 'currency', name: 'Деньги', icon: '🪙', tier: 2, slot: 5, req: ['trade1'], money: 950, cost: { iron: 20 }, ms: 90000,
        desc: 'Стандартизированная валюта', effects: ['+20% выручка на рынке']
    },
    {
        id: 'mathematics', name: 'Математика', icon: '📐', tier: 2, slot: 6, req: ['writing'], money: 1100, cost: { glass: 15 }, ms: 100000,
        desc: 'Точные расчёты для инженерии', effects: ['Открывает Инженерные здания']
    },

    // ===== ИНДУСТРИАЛЬНАЯ ЭПОХА (5 новых) =====
    {
        id: 'steam', name: 'Паровой двигатель', icon: '🚂', tier: 3, slot: 3, req: ['iron_work', 'mechanics'], money: 1600, cost: { ingot: 30, brick: 30 }, ms: 140000,
        desc: 'Пар движет машины', effects: ['+30% скорость лент']
    },
    {
        id: 'railway', name: 'Железная дорога', icon: '🛤️', tier: 3, slot: 4, req: ['steam', 'construction'], money: 1800, cost: { iron: 50, plank: 30 }, ms: 150000,
        desc: 'Быстрая доставка грузов', effects: ['Открывает Поезда']
    },
    {
        id: 'chemistry', name: 'Химия', icon: '🧪', tier: 3, slot: 5, req: ['electronics'], money: 1700, cost: { glass: 25, water: 30 }, ms: 145000,
        desc: 'Новые материалы и удобрения', effects: ['Открывает Химический завод']
    },
    {
        id: 'banking', name: 'Банковское дело', icon: '🏦', tier: 3, slot: 6, req: ['currency'], money: 1500, cost: { brick: 25 }, ms: 130000,
        desc: 'Кредиты и инвестиции', effects: ['Открывает Банк']
    },
    {
        id: 'factory', name: 'Фабричная система', icon: '🏭', tier: 3, slot: 7, req: ['steam', 'automation'], money: 2000, cost: { ingot: 40, plank: 20 }, ms: 170000,
        desc: 'Конвейерное производство', effects: ['+50% скорость цехов']
    },

    // ===== ЭЛЕКТРИЧЕСКАЯ ЭПОХА (5 новых) =====
    {
        id: 'electricity', name: 'Электричество', icon: '⚡', tier: 4, slot: 3, req: ['chemistry', 'steam'], money: 2500, cost: { ingot: 50, glass: 30 }, ms: 200000,
        desc: 'Свет и энергия для всего', effects: ['Открывает Генераторы']
    },
    {
        id: 'radio', name: 'Радио', icon: '📻', tier: 4, slot: 4, req: ['electricity', 'electronics'], money: 2600, cost: { circuit: 20 }, ms: 210000,
        desc: 'Связь на расстоянии', effects: ['Открывает Радиовышку']
    },
    {
        id: 'combustion', name: 'ДВС', icon: '🚗', tier: 4, slot: 5, req: ['chemistry', 'factory'], money: 2700, cost: { ingot: 40, tools: 20 }, ms: 220000,
        desc: 'Мобильный транспорт', effects: ['Открывает Грузовики']
    },
    {
        id: 'mass_production', name: 'Массовое производство', icon: '📦', tier: 4, slot: 6, req: ['factory'], money: 2800, cost: { brick: 50, plank: 30 }, ms: 230000,
        desc: 'Больше за меньшее время', effects: ['+40% ёмкость складов']
    },
    {
        id: 'flight', name: 'Авиация', icon: '✈️', tier: 4, slot: 7, req: ['combustion', 'radio'], money: 3000, cost: { ingot: 60, circuit: 25 }, ms: 250000,
        desc: 'Доставка по воздуху', effects: ['Открывает Аэропорт']
    },

    // ===== ЦИФРОВАЯ ЭПОХА (4 новых) =====
    {
        id: 'computers', name: 'Компьютеры', icon: '💻', tier: 5, slot: 3, req: ['electricity', 'electronics'], money: 3500, cost: { circuit: 40, glass: 30 }, ms: 280000,
        desc: 'Вычисления на службе фабрики', effects: ['Открывает Дата-центр']
    },
    {
        id: 'internet', name: 'Интернет', icon: '🌐', tier: 5, slot: 4, req: ['computers', 'radio'], money: 3700, cost: { circuit: 50 }, ms: 300000,
        desc: 'Глобальная сеть торговли', effects: ['+30% цены на рынке']
    },
    {
        id: 'robotics', name: 'Робототехника', icon: '🦾', tier: 5, slot: 5, req: ['automation', 'computers'], money: 3800, cost: { circuit: 45, ingot: 40 }, ms: 310000,
        desc: 'Умные машины', effects: ['+5 к лимиту роботов']
    },
    {
        id: 'ai', name: 'Искусственный интеллект', icon: '🧠', tier: 5, slot: 6, req: ['computers', 'mass_production'], money: 4000, cost: { circuit: 60 }, ms: 330000,
        desc: 'Машины учатся сами', effects: ['Роботы на 50% эффективнее']
    },

    // ===== КОСМИЧЕСКАЯ ЭПОХА (3 новых) =====
    {
        id: 'rocketry', name: 'Ракетостроение', icon: '🚀', tier: 6, slot: 3, req: ['flight', 'ai'], money: 5000, cost: { ingot: 100, circuit: 50 }, ms: 400000,
        desc: 'Путь к звёздам', effects: ['Открывает Космодром']
    },
    {
        id: 'satellites', name: 'Спутники', icon: '🛰️', tier: 6, slot: 4, req: ['rocketry', 'internet'], money: 5500, cost: { circuit: 80, glass: 50 }, ms: 450000,
        desc: 'Обзор всей планеты', effects: ['Видны все острова']
    },
    {
        id: 'space_station', name: 'Космическая станция', icon: '🌌', tier: 6, slot: 5, req: ['satellites', 'megaproject'], money: 8000, cost: { circuit: 120, ingot: 150, tools: 80 }, ms: 600000,
        desc: 'Финальное достижение цивилизации', effects: ['🏆 ПОБЕДА · +100% ко всему']
    },
];

export const TECH_BY_ID: Record<TechId, Tech> = TECHS.reduce((acc, t) => {
    acc[t.id] = t;
    return acc;
}, {} as Record<TechId, Tech>);

export const TIER_META = [
    { name: 'I · Камень', color: '#8a8f98', glow: 'rgba(138,143,152,0.35)' },
    { name: 'II · Бронза', color: '#cd7f32', glow: 'rgba(205,127,50,0.35)' },
    { name: 'III · Железо', color: '#a0aec0', glow: 'rgba(160,174,192,0.35)' },
    { name: 'IV · Индустрия', color: '#b7791f', glow: 'rgba(183,121,31,0.35)' },
    { name: 'V · Электрика', color: '#ffd700', glow: 'rgba(255,215,0,0.35)' },
    { name: 'VI · Цифра', color: '#63b3ed', glow: 'rgba(99,179,237,0.35)' },
    { name: 'VII · Космос', color: '#b794f4', glow: 'rgba(183,148,244,0.35)' },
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
