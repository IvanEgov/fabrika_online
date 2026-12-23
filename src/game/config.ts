import type { ItemType, ResourceType, BoostType, BuildingType, Recipe, Quest, RobotKind, SkillKey } from './types';

export const APP_VERSION = '1.8.0';

export const TILE_SIZE = 20;
export const MAP_RADIUS = 32;
export const MAX_RADIUS = 56;
export const EXPAND_STEP = 6;
export const EXPAND_BASE_COST = 700;
export const EXPAND_GROWTH = 1.9;

export const MOVE_SPEED = 210;
export const HIT_MS = 480;
export const PICK_RADIUS = 0.75;

/** Энергосистема в ваттах. Заряд батареи — в ватт-часах. */
export const BASE_SUPPLY_W = 800;
export const BASE_BATTERY_WH = 30;
export const ENERGY_PACK = { amount: 10, price: 80 };
export const STANDBY_FACTOR = 0.2;
export const UPKEEP_RATE = 0.02;

export const MARKET_SPREAD = 2;
export const SELL_IMPACT = 0.06;
export const MARKET_RECOVERY = 0.0015;
export const BUFFER_CAP = 12;
export const SLOT_CAP = 100;

export const NODE_TARGET = 44;
export const NODE_SPAWN_MS = 3500;
export const DROP_TTL = 240000;
export const DROP_CAP = 160;

export const BELT = { price: 25, refund: 12, tickMs: 420, unlockLevel: 2, maxCatchUp: 8 };
export const SPLITTER = { price: 70, refund: 35, unlockLevel: 2 };
export const TUNNEL = { price: 120, refund: 60, baseRange: 3 };
export const DEMOLISH_REFUND = 0.5;

export const SKILL_POINT_PER_LEVEL = 1;
export const RESPEC_COST = 250;
export const SKILL_MAX = 10;
export const START_MONEY = 3000;

export function nodeTargetFor(radius: number): number {
    return Math.round(NODE_TARGET * Math.pow(radius / MAP_RADIUS, 1.6));
}

export function upkeepOf(type: BuildingType): number {
    return Math.max(1, Math.round(BUILDINGS[type].price * UPKEEP_RATE));
}

export const SKILL_META: Record<SkillKey, { name: string; icon: string; color: number; desc: string }> = {
    power: { name: 'Сила удара', icon: '💥', color: 0xff8a8a, desc: 'Каждые 2 очка: +1 урон' },
    mining_speed: { name: 'Скорость добычи', icon: '⛏️', color: 0xf6ad55, desc: '−6% времени между ударами' },
    craft_speed: { name: 'Быстрое производство', icon: '⚙️', color: 0xf6ad55, desc: '+5% скорость цехов' },
    yield_boost: { name: 'Обильный урожай', icon: '🌾', color: 0x7ef0b2, desc: 'Каждые 3 очка: +1 ресурс с узла' },
    energy_eff: { name: 'Энергоэффективность', icon: '🔌', color: 0x7ef0b2, desc: '−3% потребление мощности' },
    furnace_master: { name: 'Мастер печей', icon: '🔥', color: 0xf6ad55, desc: '+8% скорость печей' },
    smelter_master: { name: 'Мастер плавки', icon: '🔩', color: 0xf6ad55, desc: '+8% скорость плавилен' },
    lab_master: { name: 'Мастер лаборатории', icon: '⚗️', color: 0xb794f4, desc: '+8% скорость лабораторий' },
    auto_boost: { name: 'Автоматизация', icon: '🤖', color: 0x63b3ed, desc: '+5% скорость всех цехов' },
    overclock: { name: 'Разгон', icon: '⚡', color: 0xffd700, desc: '+6% скорость цехов' },
    speed: { name: 'Ноги', icon: '🏃', color: 0x7ef0b2, desc: '+8% скорость персонажа' },
    robot_speed: { name: 'Быстрые роботы', icon: '🤖', color: 0x63b3ed, desc: '+5% скорость роботов' },
    carry_capacity: { name: 'Грузоподъёмность', icon: '📦', color: 0x63b3ed, desc: 'Каждые 2 очка: +1 к грузу' },
    belt_speed: { name: 'Скорость лент', icon: '🔗', color: 0x4fd1c5, desc: '+5% скорость конвейеров' },
    belt_capacity: { name: 'Пропускная способность', icon: '📊', color: 0x4fd1c5, desc: '+4% скорость конвейеров' },
    robot_count: { name: 'Армия машин', icon: '🦾', color: 0x63b3ed, desc: 'Каждые 3 очка: +1 к лимиту роботов' },
    pathfinding: { name: 'Умные маршруты', icon: '🧭', color: 0x63b3ed, desc: '+3% скорость роботов' },
    storage_eff: { name: 'Плотное хранение', icon: '🗃️', color: 0x4fd1c5, desc: '+10 к вместимости ячейки' },
    logistics_master: { name: 'Логистический гений', icon: '🚛', color: 0x63b3ed, desc: '+6% скорость роботов' },
    teleport: { name: 'Телепортация', icon: '🌀', color: 0xb794f4, desc: '+5% скорость персонажа' },
    trade: { name: 'Торговля', icon: '💰', color: 0xffd700, desc: '+4% выручка' },
    haggle: { name: 'Торг', icon: '🤝', color: 0xffd700, desc: '−1.5% спред покупки' },
    market_insight: { name: 'Инсайт рынка', icon: '📈', color: 0xffd700, desc: '+2% выручка' },
    tax_free: { name: 'Налоговые льготы', icon: '🏛️', color: 0xffd700, desc: '+3% выручка' },
    investment: { name: 'Инвестиции', icon: '💼', color: 0xffd700, desc: '+1 💰/мин пассивно' },
    bulk_buy: { name: 'Оптовые закупки', icon: '🛒', color: 0xffd700, desc: '−1% спред покупки' },
    export_master: { name: 'Мастер экспорта', icon: '📡', color: 0x7ef0b2, desc: '+5% выручка' },
    quest_reward: { name: 'Награды квестов', icon: '🎁', color: 0xffd700, desc: '+10% награды за задачи' },
    research_fund: { name: 'Фондирование науки', icon: '🔬', color: 0xb794f4, desc: '−4% цена исследований' },
    island_tycoon: { name: 'Магнат острова', icon: '🏝️', color: 0x7ef0b2, desc: '−5% цена расширения' },
    research_speed: { name: 'Быстрая наука', icon: '⚡', color: 0xb794f4, desc: '+10% скорость исследований' },
    xp_boost: { name: 'Ускоренное обучение', icon: '🎓', color: 0xb794f4, desc: '+10% опыта' },
    discovery: { name: 'Открытия', icon: '🔍', color: 0xb794f4, desc: '+5% скорость исследований' },
    blueprint: { name: 'Чертежи', icon: '📐', color: 0x63b3ed, desc: '−3% цена построек' },
    innovation: { name: 'Инновации', icon: '💡', color: 0xb794f4, desc: '+1 очко навыка за исследование' },
    defense: { name: 'Оборона', icon: '🛡️', color: 0xff8a8a, desc: '+8% скорость башен' },
    wall_master: { name: 'Мастер стен', icon: '🧱', color: 0xff8a8a, desc: '−4% цена построек' },
    trap_master: { name: 'Мастер ловушек', icon: '🪤', color: 0xff8a8a, desc: 'Каждые 4 очка: +1 ресурс с узла' },
    guard_robots: { name: 'Боевые роботы', icon: '🤖', color: 0xff8a8a, desc: '+1 к лимиту роботов' },
    alertness: { name: 'Бдительность', icon: '👁️', color: 0xff8a8a, desc: '+6% скорость башен' },
};

export const STORAGE: Partial<Record<BuildingType, { slots: number; battery: number }>> = {
    store1: { slots: 1, battery: 5 },
    silo: { slots: 3, battery: 12 },
    warehouse: { slots: 4, battery: 15 },
    tank_farm: { slots: 5, battery: 25 },
    bunker: { slots: 6, battery: 40 },
    store9: { slots: 9, battery: 50 },
    mega_warehouse: { slots: 12, battery: 90 },
};

export const RENEWABLE_GENERATORS: Partial<Record<BuildingType, { watts: number }>> = {
    windmill: { watts: 2000 },
    water_wheel: { watts: 3000 },
    solar_panel: { watts: 30000 },
    shield_generator: { watts: 45000 },
};

export const FUEL_GENERATORS: Partial<Record<BuildingType, { watts: number; fuel: ItemType; amount: number; intervalMs: number }>> = {
    steam_engine: { watts: 9000, fuel: 'coal', amount: 1, intervalMs: 60000 },
    generator: { watts: 18000, fuel: 'oil', amount: 1, intervalMs: 45000 },
    nuclear_plant: { watts: 150000, fuel: 'uranium', amount: 1, intervalMs: 300000 },
    fusion_reactor: { watts: 600000, fuel: 'nanite', amount: 1, intervalMs: 600000 },
};

export const POWER_DRAW: Partial<Record<BuildingType, number>> = {
    library: 300, university: 1200, observatory: 3000, data_center: 12000, ai_core: 40000,
    tower: 2000, barracks: 800,
};

export const SCIENCE: Partial<Record<BuildingType, number>> = {
    library: 0.3,
    university: 0.7,
    observatory: 1.2,
    data_center: 2.0,
    ai_core: 4.0,
};

export interface AuraEffect {
    prod?: number; belt?: number; robot?: number; sell?: number;
    supply?: number; draw?: number; robotMax?: number; income?: number;
}

export const AURA: Partial<Record<BuildingType, AuraEffect>> = {
    fountain: { supply: 0.05 },
    garden: { prod: 0.04 },
    statue: { sell: 0.05 },
    lamp: { robot: 0.06, draw: -0.03 },
    barracks: { robotMax: 2 },
    market_stall: { sell: 0.08 },
    bank: { income: 4 },
    spaceport: { prod: 0.25, sell: 0.25, belt: 0.25, robot: 0.25, supply: 0.2 },
};

export const TOWERS: Partial<Record<BuildingType, { range: number; ms: number; dmg: number; ammo: number }>> = {
    tower: { range: 5, ms: 2200, dmg: 1, ammo: 1 },
};

export const ROBOTS: Record<RobotKind, { name: string; icon: string; badge: string; color: number; basePrice: number; growth: number; max: number; speed: number; actMs: number; carry: number }> = {
    breaker: { name: 'Разрушитель', icon: '🤖', badge: '⛏️', color: 0x9b2c2c, basePrice: 180, growth: 1.55, max: 5, speed: 140, actMs: 1100, carry: 0 },
    hauler: { name: 'Носильщик', icon: '🤖', badge: '📦', color: 0x2c5282, basePrice: 160, growth: 1.5, max: 6, speed: 165, actMs: 450, carry: 4 },
};

export const ITEMS: Record<ItemType, { name: string; icon: string; color: number; basePrice: number }> = {
    wood: { name: 'Дерево', icon: '🌲', color: 0x8b5a2b, basePrice: 1 },
    stone: { name: 'Камень', icon: '🪨', color: 0x8a8f98, basePrice: 1 },
    iron: { name: 'Железо', icon: '⛏️', color: 0x5a6b82, basePrice: 1 },
    food: { name: 'Еда', icon: '🍎', color: 0xffa500, basePrice: 1 },
    water: { name: 'Вода', icon: '💧', color: 0x4169e1, basePrice: 1 },
    animal: { name: 'Животное', icon: '🐇', color: 0xdeb887, basePrice: 1 },
    coal: { name: 'Уголь', icon: '⚫', color: 0x2d2d2d, basePrice: 1 },
    oil: { name: 'Нефть', icon: '🛢️', color: 0x3d4450, basePrice: 1 },
    uranium: { name: 'Уран', icon: '☢️', color: 0x48bb78, basePrice: 3 },
    plank: { name: 'Доски', icon: '🟫', color: 0xb07d47, basePrice: 14 },
    brick: { name: 'Кирпич', icon: '🧱', color: 0xd69e2e, basePrice: 16 },
    acid: { name: 'Кислота', icon: '⚗️', color: 0x9f7aea, basePrice: 18 },
    glass: { name: 'Стекло', icon: '🔷', color: 0x38b2ac, basePrice: 20 },
    fertilizer: { name: 'Удобрение', icon: '🌿', color: 0x68d391, basePrice: 16 },
    frame: { name: 'Каркас', icon: '🔲', color: 0xa0aec0, basePrice: 45 },
    glue: { name: 'Клей', icon: '🩹', color: 0xf6ad55, basePrice: 60 },
    ingot: { name: 'Слиток', icon: '🔩', color: 0xa0aec0, basePrice: 24 },
    steel: { name: 'Сталь', icon: '🏗️', color: 0xb8c4d0, basePrice: 45 },
    tools: { name: 'Инструменты', icon: '🛠️', color: 0x63b3ed, basePrice: 95 },
    plastic: { name: 'Пластик', icon: '🧴', color: 0x4fd1c5, basePrice: 22 },
    circuit: { name: 'Микросхемы', icon: '💠', color: 0xb794f4, basePrice: 60 },
    chip: { name: 'Процессоры', icon: '💾', color: 0x7f9cf5, basePrice: 180 },
    nanite: { name: 'Наниты', icon: '🔮', color: 0xff5ea8, basePrice: 420 },
    car: { name: 'Автомобиль', icon: '🚗', color: 0xe53e3e, basePrice: 650 },
    plane: { name: 'Самолёт', icon: '✈️', color: 0x4299e1, basePrice: 1500 },
    ammo: { name: 'Патроны', icon: '🎯', color: 0xff8a8a, basePrice: 6 },
    boost_speed: { name: 'Ускоритель', icon: '⚡', color: 0xffd700, basePrice: 220 },
    boost_yield: { name: 'Усилитель', icon: '💎', color: 0xff5ea8, basePrice: 320 },
    boost_eff: { name: 'Эконом-ядро', icon: '🔌', color: 0x7ef0b2, basePrice: 260 },
};

export const RESOURCE_TYPES: ResourceType[] = ['wood', 'stone', 'iron', 'food', 'water', 'animal'];
export const PRODUCT_TYPES: ItemType[] = [
    'coal', 'oil', 'uranium', 'plank', 'brick', 'acid', 'glass', 'fertilizer', 'glue', 'frame',
    'ingot', 'steel', 'tools', 'plastic', 'circuit', 'chip', 'nanite', 'car', 'plane', 'ammo',
];
export const BOOST_TYPES: BoostType[] = ['boost_speed', 'boost_yield', 'boost_eff', 'fertilizer'];
export const TRADE_ITEMS: ItemType[] = [...RESOURCE_TYPES, ...PRODUCT_TYPES, ...BOOST_TYPES];
export const ALL_ITEMS = Object.keys(ITEMS) as ItemType[];

export const BOOSTS: Record<BoostType, { desc: string }> = {
    boost_speed: { desc: 'Скорость производства ×1.5' },
    boost_yield: { desc: '+1 к выходу за цикл' },
    boost_eff: { desc: '−40% потребляемой мощности' },
    fertilizer: { desc: 'Рост ×1.5 и +1 к выходу — Лесничий и Ферма' },
};

export const RESOURCES: Record<ResourceType, { hp: number; drops: number; weight: number }> = {
    wood: { hp: 3, drops: 3, weight: 22 },
    stone: { hp: 4, drops: 4, weight: 22 },
    iron: { hp: 5, drops: 2, weight: 12 },
    food: { hp: 2, drops: 3, weight: 16 },
    water: { hp: 2, drops: 4, weight: 16 },
    animal: { hp: 3, drops: 2, weight: 12 },
};

export const BUILDINGS: Record<BuildingType, { name: string; icon: string; w: number; h: number; price: number; buildMs: number; color: number; unlockLevel?: number }> = {
    forester: { name: 'Лесничий', icon: '🌲', w: 2, h: 2, price: 160, buildMs: 22000, color: 0x2d8a3a },
    farm: { name: 'Ферма', icon: '🌾', w: 3, h: 3, price: 180, buildMs: 26000, color: 0x68d391 },
    well: { name: 'Колодец', icon: '🪣', w: 1, h: 1, price: 120, buildMs: 16000, color: 0x4299e1 },
    quarry: { name: 'Каменоломня', icon: '⛏️', w: 3, h: 3, price: 320, buildMs: 42000, color: 0x718096 },
    coal_mine: { name: 'Угольная шахта', icon: '⚫', w: 3, h: 3, price: 420, buildMs: 52000, color: 0x2d2d2d },
    mine: { name: 'Шахта', icon: '🕳️', w: 3, h: 3, price: 620, buildMs: 70000, color: 0x4a5568 },
    uranium_mine: { name: 'Урановая шахта', icon: '☢️', w: 3, h: 3, price: 2800, buildMs: 240000, color: 0x48bb78 },
    oil_rig: { name: 'Нефтевышка', icon: '🛢️', w: 4, h: 4, price: 2000, buildMs: 160000, color: 0x2d3748 },
    ranch: { name: 'Ранчо', icon: '🐇', w: 3, h: 3, price: 400, buildMs: 44000, color: 0xdeb887 },
    compost: { name: 'Компостная', icon: '♻️', w: 2, h: 2, price: 380, buildMs: 30000, color: 0x68d391 },
    furnace: { name: 'Печь', icon: '🔥', w: 2, h: 2, price: 200, buildMs: 24000, color: 0xb7791f },
    sawmill: { name: 'Лесопилка', icon: '🪚', w: 2, h: 2, price: 300, buildMs: 22000, color: 0x8a6d3b },
    charcoal_kiln: { name: 'Углежог', icon: '🪵', w: 2, h: 2, price: 340, buildMs: 26000, color: 0x4a3728 },
    bakery: { name: 'Бродильня', icon: '🍶', w: 2, h: 2, price: 340, buildMs: 26000, color: 0x9f7aea },
    smelter: { name: 'Плавильня', icon: '⚙️', w: 3, h: 3, price: 400, buildMs: 48000, color: 0xc05621 },
    glassworks: { name: 'Стекольня', icon: '🔷', w: 3, h: 3, price: 450, buildMs: 36000, color: 0x2c7a7b },
    frame_shop: { name: 'Каркасная', icon: '🔲', w: 3, h: 3, price: 520, buildMs: 38000, color: 0xa0aec0 },
    workshop: { name: 'Мастерская', icon: '🛠️', w: 4, h: 4, price: 500, buildMs: 64000, color: 0x2b6cb0 },
    lab: { name: 'Лаборатория', icon: '🧪', w: 3, h: 3, price: 800, buildMs: 46000, color: 0x553c9a },
    glue_factory: { name: 'Клееварня', icon: '🩹', w: 3, h: 3, price: 1400, buildMs: 78000, color: 0xf6ad55 },
    megafurnace: { name: 'Мега-печь', icon: '🏭', w: 3, h: 3, price: 1200, buildMs: 84000, color: 0x9b2c2c },
    chemical_plant: { name: 'Химзавод', icon: '🧴', w: 4, h: 4, price: 2400, buildMs: 110000, color: 0x38b2ac },
    steel_mill: { name: 'Сталелитейный', icon: '🏗️', w: 5, h: 5, price: 3000, buildMs: 140000, color: 0xa0aec0 },
    arsenal: { name: 'Арсенал', icon: '🎯', w: 3, h: 3, price: 1800, buildMs: 92000, color: 0xff8a8a },
    electronics_factory: { name: 'Электроника', icon: '💾', w: 4, h: 4, price: 3800, buildMs: 160000, color: 0x63b3ed },
    car_factory: { name: 'Автозавод', icon: '🚗', w: 5, h: 5, price: 5200, buildMs: 200000, color: 0xe53e3e },
    nanotech_lab: { name: 'Нанотехнологии', icon: '🔮', w: 4, h: 4, price: 9000, buildMs: 260000, color: 0xff5ea8 },
    plane_factory: { name: 'Авиастроение', icon: '✈️', w: 6, h: 6, price: 12000, buildMs: 320000, color: 0x4299e1 },
    store1: { name: 'Ящик', icon: '🧰', w: 1, h: 1, price: 60, buildMs: 10000, color: 0x8a6d3b },
    silo: { name: 'Силос', icon: '🌽', w: 2, h: 2, price: 380, buildMs: 28000, color: 0xd69e2e },
    warehouse: { name: 'Склад', icon: '📦', w: 2, h: 2, price: 250, buildMs: 24000, color: 0x718096 },
    tank_farm: { name: 'Резервуары', icon: '🛢️', w: 3, h: 3, price: 880, buildMs: 56000, color: 0x2d3748 },
    bunker: { name: 'Бункер', icon: '🏰', w: 3, h: 3, price: 1600, buildMs: 90000, color: 0x3d4450 },
    store9: { name: 'Депо', icon: '🏬', w: 3, h: 3, price: 700, buildMs: 46000, color: 0x4a5568 },
    mega_warehouse: { name: 'Мегасклад', icon: '🏢', w: 4, h: 4, price: 2600, buildMs: 120000, color: 0x4a5568 },
    windmill: { name: 'Мельница', icon: '🌬️', w: 2, h: 2, price: 280, buildMs: 24000, color: 0xe2e8f0 },
    water_wheel: { name: 'Водяное колесо', icon: '💧', w: 2, h: 2, price: 400, buildMs: 32000, color: 0x4299e1 },
    steam_engine: { name: 'Паровая машина', icon: '🚂', w: 3, h: 3, price: 820, buildMs: 52000, color: 0x718096 },
    generator: { name: 'Генератор', icon: '⚡', w: 3, h: 3, price: 1200, buildMs: 66000, color: 0xb7791f },
    solar_panel: { name: 'Солнечные панели', icon: '☀️', w: 4, h: 4, price: 2500, buildMs: 96000, color: 0xf6ad55 },
    shield_generator: { name: 'Генератор щита', icon: '🛡️', w: 4, h: 4, price: 6000, buildMs: 190000, color: 0x63b3ed },
    nuclear_plant: { name: 'АЭС', icon: '☢️', w: 5, h: 5, price: 8000, buildMs: 240000, color: 0x48bb78 },
    fusion_reactor: { name: 'Термояд', icon: '🌟', w: 6, h: 6, price: 20000, buildMs: 460000, color: 0xb794f4 },
    library: { name: 'Библиотека', icon: '📚', w: 2, h: 2, price: 480, buildMs: 20000, color: 0x8b5a2b },
    university: { name: 'Университет', icon: '🎓', w: 3, h: 3, price: 1500, buildMs: 45000, color: 0x553c9a },
    observatory: { name: 'Обсерватория', icon: '🔭', w: 3, h: 3, price: 3000, buildMs: 70000, color: 0x2d3748 },
    data_center: { name: 'Дата-центр', icon: '💻', w: 4, h: 4, price: 5000, buildMs: 90000, color: 0x1a365d },
    ai_core: { name: 'Ядро ИИ', icon: '🧠', w: 5, h: 5, price: 15000, buildMs: 150000, color: 0xb794f4 },
    wall: { name: 'Стена', icon: '🧱', w: 1, h: 1, price: 60, buildMs: 6000, color: 0x718096 },
    tower: { name: 'Башня', icon: '🗼', w: 2, h: 2, price: 420, buildMs: 32000, color: 0x4a5568 },
    barracks: { name: 'Казармы', icon: '⚔️', w: 3, h: 3, price: 900, buildMs: 60000, color: 0x9b2c2c },
    fountain: { name: 'Фонтан', icon: '⛲', w: 2, h: 2, price: 220, buildMs: 18000, color: 0x4299e1 },
    garden: { name: 'Сад', icon: '🌸', w: 3, h: 3, price: 360, buildMs: 24000, color: 0x68d391 },
    statue: { name: 'Статуя', icon: '🗿', w: 2, h: 2, price: 520, buildMs: 32000, color: 0xa0aec0 },
    lamp: { name: 'Фонарь', icon: '💡', w: 1, h: 1, price: 80, buildMs: 7000, color: 0xffd700 },
    market_stall: { name: 'Торговая лавка', icon: '🏪', w: 2, h: 2, price: 400, buildMs: 28000, color: 0xd69e2e },
    bank: { name: 'Банк', icon: '🏦', w: 3, h: 3, price: 1800, buildMs: 96000, color: 0x2b6cb0 },
    spaceport: { name: 'Космодром', icon: '🚀', w: 6, h: 6, price: 30000, buildMs: 600000, color: 0x553c9a },
};

export const RECIPES: Partial<Record<BuildingType, Recipe>> = {
    forester: { in: { water: 1 }, out: { wood: 2 }, ms: 12000, power: 600 },
    farm: { in: {}, out: { food: 2 }, ms: 13000, power: 500 },
    well: { in: {}, out: { water: 2 }, ms: 10000, power: 400 },
    quarry: { in: {}, out: { stone: 2 }, ms: 16000, power: 900 },
    coal_mine: { in: {}, out: { coal: 2 }, ms: 18000, power: 1200 },
    mine: { in: {}, out: { iron: 1 }, ms: 20000, power: 1500 },
    uranium_mine: { in: {}, out: { uranium: 1 }, ms: 34000, power: 6000 },
    oil_rig: { in: {}, out: { oil: 1 }, ms: 24000, power: 4000 },
    ranch: { in: { food: 1, water: 1 }, out: { animal: 1 }, ms: 20000, power: 500 },
    compost: { in: { animal: 1, food: 1, water: 1 }, out: { fertilizer: 1 }, ms: 18000, power: 400 },
    sawmill: { in: { wood: 2 }, out: { plank: 1 }, ms: 12000, power: 1200 },
    charcoal_kiln: { in: { wood: 2, water: 1 }, out: { coal: 1 }, ms: 18000, power: 800 },
    furnace: { in: { stone: 2 }, out: { brick: 1 }, ms: 15000, power: 1500 },
    bakery: { in: { food: 2, water: 1 }, out: { acid: 2 }, ms: 14000, power: 900 },
    smelter: { in: { iron: 2, wood: 1 }, out: { ingot: 1 }, ms: 28000, power: 4000 },
    glassworks: { in: { stone: 2, water: 1 }, out: { glass: 1 }, ms: 18000, power: 3500 },
    frame_shop: { in: { plank: 2 }, out: { frame: 1 }, ms: 16000, power: 1400 },
    workshop: { in: { ingot: 1, plank: 2 }, out: { tools: 1 }, ms: 40000, power: 5000 },
    lab: { in: { glass: 1, ingot: 1 }, out: { circuit: 1 }, ms: 24000, power: 6000 },
    glue_factory: { in: { plastic: 1, acid: 1 }, out: { glue: 1 }, ms: 22000, power: 5000 },
    megafurnace: { in: { stone: 6, wood: 2 }, out: { brick: 4 }, ms: 20000, power: 9000 },
    chemical_plant: { in: { oil: 2, water: 1 }, out: { plastic: 1 }, ms: 24000, power: 12000 },
    steel_mill: { in: { iron: 2, brick: 1 }, out: { steel: 1 }, ms: 28000, power: 16000 },
    arsenal: { in: { steel: 1, coal: 1 }, out: { ammo: 8 }, ms: 26000, power: 8000 },
    electronics_factory: { in: { circuit: 2, glass: 1, glue: 1 }, out: { chip: 1 }, ms: 32000, power: 22000 },
    nanotech_lab: { in: { chip: 2, plastic: 1 }, out: { nanite: 1 }, ms: 48000, power: 60000 },
    car_factory: { in: { steel: 2, plastic: 1, chip: 1 }, out: { car: 1 }, ms: 56000, power: 40000 },
    plane_factory: { in: { steel: 3, chip: 2, plastic: 1 }, out: { plane: 1 }, ms: 84000, power: 90000 },
};

export const TERMINAL_CELL = { x: 0, y: -3 };
export const BOOST_SLOTS = 2;

export const QUESTS: Quest[] = [
    { id: 'q1', title: 'Разрушь 3 узла', hint: 'ПКМ по ресурсу — удар', kind: 'break', target: 3, money: 250, xp: 25 },
    { id: 'q2', title: 'Подбери 5 выпавших', hint: 'Наступи на рассыпанный ресурс', kind: 'pickup', target: 5, money: 250, xp: 25 },
    { id: 'q3', title: 'Построй печь', hint: 'Стройка → Производство → 🔥 Печь', kind: 'build', building: 'furnace', target: 1, money: 400, xp: 30 },
    { id: 'q4', title: 'Произведи 3 кирпича', hint: 'Клик по зданию → Внести сырьё', kind: 'produce', item: 'brick', target: 3, money: 500, xp: 40 },
    { id: 'q5', title: 'Купи разрушителя', hint: 'Он ломает узлы сам', kind: 'breaker', target: 1, money: 400, xp: 40 },
    { id: 'q6', title: 'Купи носильщика', hint: 'Он носит ресурсы в здания и на склад', kind: 'hauler', target: 1, money: 400, xp: 40 },
    { id: 'q7', title: 'Поставь буст в здание', hint: 'Купи буст на рынке → внутрь здания', kind: 'boost', target: 1, money: 600, xp: 50 },
    { id: 'q8', title: 'Изучи 2 технологии', hint: '🔬 Дерево исследований · клавиша C', kind: 'techs', target: 2, money: 700, xp: 60 },
    { id: 'q9', title: 'Проложи 10 конвейеров', hint: 'Ур.2 → 🔗 Лента · тяни мышкой', kind: 'belts', target: 10, money: 700, xp: 70 },
    { id: 'q10', title: 'Экспортируй 12 по ленте', hint: 'Лента от печи → в терминал 📡', kind: 'exported', target: 12, money: 900, xp: 80 },
    { id: 'q11', title: 'Сохрани 60 ресурсов', hint: 'Построй 🧰/📦 и складируй по 100 в ячейку', kind: 'stored', target: 60, money: 900, xp: 80 },
    { id: 'q12', title: 'Расширь остров до 38', hint: 'Кнопка 🗺 в левой панели', kind: 'radius', target: 38, money: 1500, xp: 100 },
    { id: 'q13', title: 'Изучи 10 технологий', hint: 'Библиотеки и университеты ускоряют науку', kind: 'techs', target: 10, money: 1800, xp: 120 },
    { id: 'q14', title: 'Произведи 5 инструментов', hint: 'Мастерская: слиток + доски', kind: 'produce', item: 'tools', target: 5, money: 2200, xp: 150 },
    { id: 'q15', title: 'Накопи 20000 монет', hint: 'Продавай процессоры и наниты, следи за расходом', kind: 'money', target: 20000, money: 3000, xp: 200 },
    { id: 'q16', title: 'Заверши Мегапроект', hint: 'Финальная технология VII эпохи', kind: 'techs', target: 45, money: 0, xp: 0 },
];