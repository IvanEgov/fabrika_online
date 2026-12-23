import type { BuildingType, ItemType, Tech, TechId } from './types';
import { MARKET_SPREAD, BELT, TUNNEL } from './config';

export const TECHS: Tech[] = [
    { id: 'fire', name: 'Огонь', icon: '🔥', tier: 0, slot: 0, req: [], money: 150, cost: { wood: 12 }, ms: 14000, desc: 'Первая технология человечества.', effects: ['Открывает 🔥 Печь и 🪵 Углежог', '+5% скорость цехов'] },
    { id: 'logging', name: 'Лесозаготовка', icon: '🪚', tier: 0, slot: 1, req: [], money: 200, cost: { wood: 20 }, ms: 16000, desc: 'Пилы превращают дерево в доски и каркасы.', effects: ['Открывает 🪚 Лесопилку и 🔲 Каркасную'] },
    { id: 'masonry', name: 'Каменная кладка', icon: '🧱', tier: 0, slot: 2, req: [], money: 260, cost: { stone: 24, brick: 6 }, ms: 20000, desc: 'Раствор и кладка для больших хранилищ.', effects: ['Открывает 🏬 Депо и 🌽 Силос'] },
    { id: 'pottery', name: 'Гончарство', icon: '🏺', tier: 0, slot: 3, req: [], money: 190, cost: { stone: 16 }, ms: 16000, desc: 'Глиняная тара для хранения.', effects: ['+10 к вместимости ячейки'] },
    { id: 'hydraulics', name: 'Гидравлика', icon: '💧', tier: 0, slot: 4, req: [], money: 240, cost: { water: 16, food: 10 }, ms: 18000, desc: 'Водяные колёса дают даровые ватты.', effects: ['Открывает 🪣 Колодец и 💧 Колесо (3 кВт)', '+10 Вт·ч батареи'] },
    { id: 'agriculture', name: 'Земледелие', icon: '🌾', tier: 0, slot: 5, req: ['fire'], money: 260, cost: { food: 16, water: 8 }, ms: 20000, desc: 'Поля, скот и брожение кормят фабрику.', effects: ['Открывает 🌾 Ферму, 🐇 Ранчо, 🍶 Бродильню, ♻️ Компостную'] },

    { id: 'bronze_work', name: 'Бронзовое дело', icon: '🥉', tier: 1, slot: 0, req: ['fire'], money: 420, cost: { iron: 10, stone: 16 }, ms: 30000, desc: 'Сплавы прочнее камня.', effects: ['−1 удар до разрушения узла'] },
    { id: 'glassmaking', name: 'Стеклоделие', icon: '🔷', tier: 1, slot: 1, req: ['logging', 'masonry'], money: 400, cost: { brick: 14, plank: 8 }, ms: 32000, desc: 'Высокие печи плавят камень в стекло.', effects: ['Открывает 🔷 Стекольню'] },
    { id: 'mechanics', name: 'Механика', icon: '⚙️', tier: 1, slot: 2, req: ['logging'], money: 480, cost: { plank: 14, brick: 8 }, ms: 34000, desc: 'Передачи, подшипники и подземные тоннели.', effects: ['+20% скорость цехов', 'Открывает 🌬️ Мельницу (2 кВт)', 'Открывает 🕳️ Тоннель · 3 клетки'] },
    { id: 'wheel', name: 'Колесо', icon: '🛞', tier: 1, slot: 3, req: ['masonry'], money: 440, cost: { wood: 24, plank: 8 }, ms: 30000, desc: 'Транспорт становится быстрее.', effects: ['+20% скорость роботов', '+1 к грузу'] },
    { id: 'logistics1', name: 'Логистика I', icon: '🤖', tier: 1, slot: 4, req: ['masonry'], money: 430, cost: { brick: 14, plank: 8 }, ms: 32000, desc: 'Маршруты и диспетчеризация.', effects: ['+2 к лимиту роботов', '+25% скорость лент'] },
    { id: 'writing', name: 'Письменность', icon: '📜', tier: 1, slot: 5, req: ['pottery'], money: 380, cost: { food: 12, plank: 6 }, ms: 26000, desc: 'Записи ускоряют науку.', effects: ['Открывает 📚 Библиотеку', '+20% скорость исследований'] },
    { id: 'sailing', name: 'Мореплавание', icon: '⛵', tier: 1, slot: 6, req: ['hydraulics', 'wheel'], money: 560, cost: { plank: 18, water: 16 }, ms: 38000, desc: 'Открывает новые земли за водой.', effects: ['+12 к пределу радиуса острова', '−25% цена расширения'] },

    { id: 'iron_work', name: 'Кузнечное дело', icon: '⚒️', tier: 2, slot: 0, req: ['bronze_work'], money: 700, cost: { iron: 20, brick: 14 }, ms: 46000, desc: 'Железо прочнее бронзы.', effects: ['Открывает ⚙️ Плавильню и 🛠️ Мастерскую', '+15% скорость цехов'] },
    { id: 'electronics', name: 'Электроника', icon: '💠', tier: 2, slot: 1, req: ['glassmaking', 'mechanics'], money: 700, cost: { glass: 14, ingot: 12 }, ms: 48000, desc: 'Стекло и металл становятся микросхемами.', effects: ['Открывает 🧪 Лабораторию'] },
    { id: 'geology', name: 'Геология', icon: '🔬', tier: 2, slot: 2, req: ['glassmaking'], money: 620, cost: { stone: 24, glass: 10 }, ms: 44000, desc: 'Ты знаешь, где трещина в породе.', effects: ['Открывает ⛏️ Каменоломню, 🕳️ Шахту, ⚫ Угольную шахту', '+1 ресурс с узла'] },
    { id: 'construction', name: 'Архитектура', icon: '🏛️', tier: 2, slot: 3, req: ['masonry', 'iron_work'], money: 780, cost: { brick: 26, plank: 14 }, ms: 50000, desc: 'Большие и прочные здания.', effects: ['−20% цена построек', 'Открывает 🏢 Мегасклад'] },
    { id: 'currency', name: 'Деньги', icon: '🪙', tier: 2, slot: 4, req: ['writing'], money: 740, cost: { ingot: 10, acid: 8 }, ms: 44000, desc: 'Единая валюта для торговли.', effects: ['Открывает 🏪 Лавку', '+15% выручка'] },
    { id: 'trade1', name: 'Торговые пути', icon: '💰', tier: 2, slot: 5, req: ['logistics1', 'currency'], money: 660, cost: { plank: 16, glass: 10 }, ms: 44000, desc: 'Свои караваны вместо посредников.', effects: ['+12% выручка', 'Спред покупки 2.00 → 1.70'] },
    { id: 'mathematics', name: 'Математика', icon: '📐', tier: 2, slot: 6, req: ['writing'], money: 860, cost: { glass: 10, acid: 10 }, ms: 52000, desc: 'Точные расчёты для инженерии.', effects: ['Открывает 🎓 Университет', '+25% скорость исследований'] },

    { id: 'steam', name: 'Паровой двигатель', icon: '🚂', tier: 3, slot: 0, req: ['iron_work', 'mechanics'], money: 1200, cost: { ingot: 20, brick: 18 }, ms: 70000, desc: 'Пар движет машины, уголь их кормит.', effects: ['Открывает 🚂 Паровую машину (9 кВт)', '+20% скорость лент', 'Тоннель +3 клетки'] },
    { id: 'chemistry', name: 'Химия', icon: '🧴', tier: 3, slot: 1, req: ['electronics'], money: 1300, cost: { glass: 16, water: 20 }, ms: 72000, desc: 'Нефть становится пластиком, кислота — клеем.', effects: ['Открывает 🛢️ Нефтевышку, 🧴 Химзавод, 🩹 Клееварню'] },
    { id: 'factory', name: 'Фабричная система', icon: '🏭', tier: 3, slot: 2, req: ['steam', 'mechanics'], money: 1500, cost: { ingot: 24, plank: 16 }, ms: 80000, desc: 'Конвейерное производство.', effects: ['Открывает 🏭 Мега-печь', '+30% скорость цехов'] },
    { id: 'banking', name: 'Банковское дело', icon: '🏦', tier: 3, slot: 3, req: ['currency'], money: 1150, cost: { brick: 18, acid: 10 }, ms: 66000, desc: 'Кредиты и пассивный доход.', effects: ['Открывает 🏦 Банк', '+3 💰/мин'] },
    { id: 'railway', name: 'Железная дорога', icon: '🛤️', tier: 3, slot: 4, req: ['steam', 'construction'], money: 1350, cost: { steel: 6, plank: 20 }, ms: 74000, desc: 'Быстрая доставка грузов и длинные тоннели.', effects: ['+30% скорость роботов', '+2 к грузу', 'Тоннель +4 клетки'] },
    { id: 'industry', name: 'Индустриализация', icon: '🏗️', tier: 3, slot: 5, req: ['factory', 'geology'], money: 1200, cost: { circuit: 8, brick: 20 }, ms: 72000, desc: 'Масштаб вместо ремесла.', effects: ['Открывает 🏗️ Сталелитейный', '+25% цехов', '+20 Вт·ч батареи'] },
    { id: 'automation', name: 'Автоматизация', icon: '🔗', tier: 3, slot: 6, req: ['electronics', 'logistics1'], money: 1050, cost: { circuit: 10, ingot: 16 }, ms: 68000, desc: 'Фабрика работает без человека.', effects: ['+30% скорость лент', '+2 робота', 'Тоннель +3 клетки'] },

    { id: 'electricity', name: 'Электричество', icon: '⚡', tier: 4, slot: 0, req: ['chemistry', 'steam'], money: 1900, cost: { ingot: 30, glass: 18 }, ms: 100000, desc: 'Сеть под напряжением: генератор на нефти.', effects: ['Открывает ⚡ Генератор (18 кВт)', '+25% выработка мощности'] },
    { id: 'combustion', name: 'ДВС', icon: '🚗', tier: 4, slot: 1, req: ['chemistry', 'factory'], money: 2000, cost: { steel: 10, tools: 8 }, ms: 104000, desc: 'Мобильный транспорт.', effects: ['Открывает 🚗 Автозавод', '+25% скорость роботов'] },
    { id: 'mass_production', name: 'Массовое производство', icon: '📦', tier: 4, slot: 2, req: ['factory'], money: 2100, cost: { brick: 30, plank: 20 }, ms: 108000, desc: 'Больше за меньшее время.', effects: ['Открывает 🛢️ Резервуары', '+40 к вместимости ячейки', '−10% потребление'] },
    { id: 'radio', name: 'Радио', icon: '📻', tier: 4, slot: 3, req: ['electricity', 'electronics'], money: 1950, cost: { circuit: 14, glass: 12 }, ms: 100000, desc: 'Связь на расстоянии.', effects: ['Открывает 🔭 Обсерваторию', '+25% исследований'] },
    { id: 'flight', name: 'Авиация', icon: '✈️', tier: 4, slot: 4, req: ['combustion', 'radio'], money: 2250, cost: { steel: 14, circuit: 14 }, ms: 116000, desc: 'Доставка по воздуху.', effects: ['Открывает ✈️ Авиастроение', '−20% расширение'] },
    { id: 'fortification', name: 'Фортификация', icon: '🛡️', tier: 4, slot: 5, req: ['construction'], money: 1450, cost: { brick: 22, steel: 4 }, ms: 76000, desc: 'Башни добывают сами, но жгут патроны.', effects: ['Открывает 🗼 Башню, 🎯 Арсенал, 🧱 Стену, ⚔️ Казармы, 🏰 Бункер'] },

    { id: 'computers', name: 'Компьютеры', icon: '💻', tier: 5, slot: 0, req: ['electricity', 'electronics'], money: 2600, cost: { circuit: 24, glass: 18 }, ms: 136000, desc: 'Вычисления на службе фабрики.', effects: ['Открывает 💾 Электронику и 💻 Дата-центр'] },
    { id: 'internet', name: 'Интернет', icon: '🌐', tier: 5, slot: 1, req: ['computers', 'radio'], money: 2800, cost: { chip: 6, circuit: 14 }, ms: 144000, desc: 'Глобальная сеть торговли.', effects: ['+30% выручка', 'Спред покупки → 1.40'] },
    { id: 'robotics', name: 'Робототехника', icon: '🦾', tier: 5, slot: 2, req: ['automation', 'computers'], money: 2900, cost: { chip: 8, steel: 12 }, ms: 148000, desc: 'Умные машины.', effects: ['+3 к лимиту роботов', '+40% скорость роботов'] },
    { id: 'ai', name: 'Искусственный интеллект', icon: '🧠', tier: 5, slot: 3, req: ['computers', 'mass_production'], money: 3000, cost: { chip: 12, plastic: 10 }, ms: 156000, desc: 'Машины учатся сами.', effects: ['Открывает 🧠 Ядро ИИ', '+60% исследований', '−15% потребление'] },
    { id: 'nanotech', name: 'Нанотехнологии', icon: '🔮', tier: 5, slot: 4, req: ['ai', 'chemistry'], money: 3400, cost: { chip: 14, plastic: 14 }, ms: 168000, desc: 'Материя по запросу.', effects: ['Открывает 🔮 Нанотехнологии', '+25% цехов'] },
    { id: 'solar', name: 'Солнечная энергия', icon: '☀️', tier: 5, slot: 5, req: ['electricity'], money: 2400, cost: { glass: 24, steel: 8 }, ms: 124000, desc: 'Чистая энергия светила — без топлива.', effects: ['Открывает ☀️ Панели (30 кВт)', '+40 Вт·ч батареи'] },

    { id: 'rocketry', name: 'Ракетостроение', icon: '🚀', tier: 6, slot: 0, req: ['flight', 'ai'], money: 3800, cost: { steel: 24, chip: 14 }, ms: 190000, desc: 'Путь к звёздам.', effects: ['Открывает 🚀 Космодром'] },
    { id: 'nuclear', name: 'Ядерная энергия', icon: '☢️', tier: 6, slot: 1, req: ['electricity', 'nanotech'], money: 4100, cost: { steel: 20, nanite: 3 }, ms: 200000, desc: 'Энергия атома из урана.', effects: ['Открывает ☢️ АЭС (150 кВт), ⛏️ Урановую шахту, 🛡️ Щит', '+50% выработка мощности'] },
    { id: 'satellites', name: 'Спутники', icon: '🛰️', tier: 6, slot: 2, req: ['rocketry', 'internet'], money: 4200, cost: { chip: 18, glass: 24 }, ms: 210000, desc: 'Обзор всей планеты.', effects: ['+25% выручка', '−25% расширение', '+12 к пределу радиуса'] },
    { id: 'fusion', name: 'Термояд', icon: '🌟', tier: 6, slot: 3, req: ['nuclear', 'satellites'], money: 5200, cost: { nanite: 8, steel: 30 }, ms: 250000, desc: 'Звезда в коробке, топливо — наниты.', effects: ['Открывает 🌟 Термояд (600 кВт)', '+100% выработка мощности'] },
    { id: 'space_station', name: 'Космическая станция', icon: '🌌', tier: 6, slot: 4, req: ['satellites', 'fusion'], money: 6800, cost: { nanite: 12, chip: 22, car: 2 }, ms: 290000, desc: 'Дом среди звёзд.', effects: ['+50% производство', '+50% выручка'] },
    { id: 'megaproject', name: 'Мегапроект', icon: '🏆', tier: 6, slot: 5, req: ['space_station', 'robotics', 'nanotech'], money: 9000, cost: { nanite: 18, plane: 2, car: 3 }, ms: 340000, desc: 'Венец инженерной мысли.', effects: ['🏆 Финальная технология', '×2 производство', '×2 выручка'] },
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
    furnace: 'fire', charcoal_kiln: 'fire',
    sawmill: 'logging', frame_shop: 'logging',
    farm: 'agriculture', ranch: 'agriculture', bakery: 'agriculture', compost: 'agriculture',
    well: 'hydraulics', water_wheel: 'hydraulics',
    store9: 'masonry', silo: 'masonry',
    glassworks: 'glassmaking', windmill: 'mechanics', library: 'writing',
    smelter: 'iron_work', workshop: 'iron_work', lab: 'electronics',
    quarry: 'geology', mine: 'geology', coal_mine: 'geology',
    mega_warehouse: 'construction', market_stall: 'currency', university: 'mathematics',
    steam_engine: 'steam',
    oil_rig: 'chemistry', chemical_plant: 'chemistry', glue_factory: 'chemistry',
    megafurnace: 'factory', bank: 'banking', steel_mill: 'industry',
    tank_farm: 'mass_production', generator: 'electricity', car_factory: 'combustion',
    observatory: 'radio', plane_factory: 'flight',
    wall: 'fortification', tower: 'fortification', barracks: 'fortification',
    bunker: 'fortification', arsenal: 'fortification',
    electronics_factory: 'computers', data_center: 'computers',
    ai_core: 'ai', nanotech_lab: 'nanotech', solar_panel: 'solar',
    spaceport: 'rocketry', nuclear_plant: 'nuclear', uranium_mine: 'nuclear',
    shield_generator: 'nuclear', fusion_reactor: 'fusion',
};

export function buildingTech(type: BuildingType): TechId | null {
    return BUILDING_TECH[type] ?? null;
}

export interface TechEffects {
    prodSpeed: number;
    beltSpeed: number;
    robotSpeed: number;
    supplyMul: number;
    drawMul: number;
    batteryBonus: number;
    sellMul: number;
    spread: number;
    robotMaxBonus: number;
    carryBonus: number;
    hpDelta: number;
    dropBonus: number;
    researchSpeed: number;
    buildDiscount: number;
    expandDiscount: number;
    maxRadiusBonus: number;
    tunnelRange: number;
    slotBonus: number;
    income: number;
}

type Eff = Partial<TechEffects>;

const EFFECTS: Partial<Record<TechId, Eff>> = {
    fire: { prodSpeed: 1.05 },
    pottery: { slotBonus: 10 },
    hydraulics: { batteryBonus: 10 },
    bronze_work: { hpDelta: -1 },
    mechanics: { prodSpeed: 1.2, tunnelRange: 0 },
    wheel: { robotSpeed: 1.2, carryBonus: 1 },
    logistics1: { robotMaxBonus: 2, beltSpeed: 1.25 },
    writing: { researchSpeed: 1.2 },
    sailing: { expandDiscount: 0.25, maxRadiusBonus: 12 },
    iron_work: { prodSpeed: 1.15 },
    geology: { dropBonus: 1 },
    construction: { buildDiscount: 0.2 },
    currency: { sellMul: 1.15 },
    trade1: { sellMul: 1.12, spread: 1.7 },
    mathematics: { researchSpeed: 1.25 },
    steam: { beltSpeed: 1.2, tunnelRange: 3 },
    factory: { prodSpeed: 1.3 },
    banking: { income: 3 },
    railway: { robotSpeed: 1.3, carryBonus: 2, tunnelRange: 4 },
    industry: { prodSpeed: 1.25, batteryBonus: 20 },
    automation: { beltSpeed: 1.3, robotMaxBonus: 2, carryBonus: 2, tunnelRange: 3 },
    electricity: { supplyMul: 1.25 },
    combustion: { robotSpeed: 1.25 },
    mass_production: { slotBonus: 40, drawMul: 0.9 },
    radio: { researchSpeed: 1.25 },
    flight: { expandDiscount: 0.2 },
    fortification: { dropBonus: 1 },
    internet: { sellMul: 1.3, spread: 1.4 },
    robotics: { robotMaxBonus: 3, robotSpeed: 1.4 },
    ai: { researchSpeed: 1.6, drawMul: 0.85 },
    nanotech: { prodSpeed: 1.25 },
    solar: { batteryBonus: 40 },
    nuclear: { supplyMul: 1.5 },
    satellites: { sellMul: 1.25, expandDiscount: 0.25, maxRadiusBonus: 12 },
    fusion: { supplyMul: 2 },
    space_station: { prodSpeed: 1.5, sellMul: 1.5 },
    megaproject: { prodSpeed: 2, sellMul: 2 },
};

export function techEffects(done: TechId[]): TechEffects {
    const out: TechEffects = {
        prodSpeed: 1, beltSpeed: 1, robotSpeed: 1, supplyMul: 1, drawMul: 1, batteryBonus: 0,
        sellMul: 1, spread: MARKET_SPREAD, robotMaxBonus: 0, carryBonus: 0, hpDelta: 0,
        dropBonus: 0, researchSpeed: 1, buildDiscount: 0, expandDiscount: 0, maxRadiusBonus: 0,
        tunnelRange: TUNNEL.baseRange, slotBonus: 0, income: 0,
    };
    for (const id of done) {
        const e = EFFECTS[id];
        if (!e) continue;
        if (e.prodSpeed) out.prodSpeed *= e.prodSpeed;
        if (e.beltSpeed) out.beltSpeed *= e.beltSpeed;
        if (e.robotSpeed) out.robotSpeed *= e.robotSpeed;
        if (e.supplyMul) out.supplyMul *= e.supplyMul;
        if (e.drawMul) out.drawMul *= e.drawMul;
        if (e.sellMul) out.sellMul *= e.sellMul;
        if (e.researchSpeed) out.researchSpeed *= e.researchSpeed;
        if (e.spread !== undefined) out.spread = Math.min(out.spread, e.spread);
        out.batteryBonus += e.batteryBonus ?? 0;
        out.robotMaxBonus += e.robotMaxBonus ?? 0;
        out.carryBonus += e.carryBonus ?? 0;
        out.hpDelta += e.hpDelta ?? 0;
        out.dropBonus += e.dropBonus ?? 0;
        out.slotBonus += e.slotBonus ?? 0;
        out.income += e.income ?? 0;
        out.maxRadiusBonus += e.maxRadiusBonus ?? 0;
        if (id !== 'mechanics') out.tunnelRange += e.tunnelRange ?? 0;
        out.buildDiscount = Math.min(0.6, out.buildDiscount + (e.buildDiscount ?? 0));
        out.expandDiscount = Math.min(0.6, out.expandDiscount + (e.expandDiscount ?? 0));
    }
    return out;
}

export function beltTickMs(done: TechId[]): number {
    return BELT.tickMs / techEffects(done).beltSpeed;
}

export function techReady(id: TechId, done: TechId[]): boolean {
    const t = TECH_BY_ID[id];
    if (!t) return false;
    return t.req.every((r) => done.includes(r) || !TECH_BY_ID[r]);
}

export function techCostItems(t: Tech): ItemType[] {
    return Object.keys(t.cost) as ItemType[];
}