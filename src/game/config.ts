import type { ItemType, ResourceType, BoostType, BuildingType, Recipe, Quest, RobotKind, SkillKey } from './types';

export const TILE_SIZE = 20;
export const MAP_RADIUS = 32;
export const MAX_RADIUS = 56;
export const EXPAND_STEP = 6;
export const EXPAND_BASE_COST = 700;
export const EXPAND_GROWTH = 1.9;

export const MOVE_SPEED = 210;
export const HIT_MS = 480;
export const PICK_RADIUS = 0.75;

export const ENERGY_REGEN_MS = 45000;
export const BASE_MAX_ENERGY = 10;
export const ENERGY_PACK = { amount: 5, price: 60 };
export const MARKET_SPREAD = 1.15;
export const BUFFER_CAP = 12;
export const SLOT_CAP = 100;

export const NODE_TARGET = 44;
export const NODE_SPAWN_MS = 3500;
export const DROP_TTL = 240000;
export const DROP_CAP = 160;

export const BELT = { price: 25, refund: 12, tickMs: 420, unlockLevel: 2, maxCatchUp: 8 };
export const SPLITTER = { price: 70, refund: 35, unlockLevel: 2 };
export const DEMOLISH_REFUND = 0.5;

export const SKILL_POINT_PER_LEVEL = 1;
export const RESPEC_COST = 250;
export const SKILL_MAX = 10;

export function nodeTargetFor(radius: number): number {
    return Math.round(NODE_TARGET * Math.pow(radius / MAP_RADIUS, 1.6));
}


export const STORAGE: Partial<Record<BuildingType, { slots: number; energy: number }>> = {
    store1: { slots: 1, energy: 2 },
    warehouse: { slots: 4, energy: 5 },
    store9: { slots: 9, energy: 12 },
};

export const ROBOTS: Record<RobotKind, { name: string; icon: string; badge: string; color: number; basePrice: number; growth: number; max: number; speed: number; actMs: number; carry: number }> = {
    breaker: { name: 'Разрушитель', icon: '🤖', badge: '⛏️', color: 0x9b2c2c, basePrice: 180, growth: 1.55, max: 5, speed: 140, actMs: 1100, carry: 0 },
    hauler: { name: 'Носильщик', icon: '🤖', badge: '📦', color: 0x2c5282, basePrice: 160, growth: 1.5, max: 6, speed: 165, actMs: 450, carry: 4 },
};

export const ITEMS: Record<ItemType, { name: string; icon: string; color: number; basePrice: number }> = {
    wood: { name: 'Дерево', icon: '🌲', color: 0x8b5a2b, basePrice: 8 },
    stone: { name: 'Камень', icon: '🪨', color: 0x8a8f98, basePrice: 10 },
    iron: { name: 'Железо', icon: '⛏️', color: 0x5a6b82, basePrice: 25 },
    food: { name: 'Еда', icon: '🍎', color: 0xffa500, basePrice: 6 },
    water: { name: 'Вода', icon: '💧', color: 0x4169e1, basePrice: 4 },
    animal: { name: 'Животное', icon: '🐇', color: 0xdeb887, basePrice: 18 },
    plank: { name: 'Доски', icon: '🪵', color: 0xb07d47, basePrice: 18 },
    brick: { name: 'Кирпич', icon: '🧱', color: 0xd69e2e, basePrice: 30 },
    glass: { name: 'Стекло', icon: '🔷', color: 0x38b2ac, basePrice: 55 },
    ingot: { name: 'Слиток', icon: '🔩', color: 0xa0aec0, basePrice: 90 },
    tools: { name: 'Инструменты', icon: '🛠️', color: 0x63b3ed, basePrice: 260 },
    circuit: { name: 'Микросхемы', icon: '💠', color: 0xb794f4, basePrice: 180 },
    boost_speed: { name: 'Ускоритель', icon: '⚡', color: 0xffd700, basePrice: 220 },
    boost_yield: { name: 'Усилитель', icon: '💎', color: 0xff5ea8, basePrice: 320 },
    boost_eff: { name: 'Эконом-ядро', icon: '🔋', color: 0x7ef0b2, basePrice: 260 },
};

export const RESOURCE_TYPES: ResourceType[] = ['wood', 'stone', 'iron', 'food', 'water', 'animal'];
export const PRODUCT_TYPES: ItemType[] = ['plank', 'brick', 'glass', 'ingot', 'tools', 'circuit'];
export const BOOST_TYPES: BoostType[] = ['boost_speed', 'boost_yield', 'boost_eff'];
export const TRADE_ITEMS: ItemType[] = [...RESOURCE_TYPES, ...PRODUCT_TYPES, ...BOOST_TYPES];
export const ALL_ITEMS = Object.keys(ITEMS) as ItemType[];

export const BOOSTS: Record<BoostType, { desc: string }> = {
    boost_speed: { desc: 'Скорость производства ×1.5' },
    boost_yield: { desc: '+1 к выходу за цикл' },
    boost_eff: { desc: '−1 энергии за цикл' },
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
    // === Существующие ===
    furnace: { name: 'Печь', icon: '🔥', w: 2, h: 2, price: 200, buildMs: 30000, color: 0xb7791f },
    sawmill: { name: 'Лесопилка', icon: '🪚', w: 2, h: 2, price: 300, buildMs: 25000, color: 0x8a6d3b },
    smelter: { name: 'Плавильня', icon: '⚙️', w: 3, h: 3, price: 400, buildMs: 60000, color: 0xc05621 },
    glassworks: { name: 'Стекольня', icon: '🔷', w: 3, h: 3, price: 450, buildMs: 40000, color: 0x2c7a7b },
    workshop: { name: 'Мастерская', icon: '🛠️', w: 4, h: 4, price: 500, buildMs: 90000, color: 0x2b6cb0 },
    lab: { name: 'Лаборатория', icon: '⚗️', w: 3, h: 3, price: 800, buildMs: 60000, color: 0x553c9a },
    megafurnace: { name: 'Мега-печь', icon: '🏭', w: 3, h: 3, price: 1200, buildMs: 120000, color: 0x9b2c2c, unlockLevel: 3 },
    store1: { name: 'Ящик', icon: '🧰', w: 1, h: 1, price: 60, buildMs: 12000, color: 0x8a6d3b },
    warehouse: { name: 'Склад', icon: '📦', w: 2, h: 2, price: 250, buildMs: 30000, color: 0x718096 },
    store9: { name: 'Депо', icon: '🏬', w: 3, h: 3, price: 700, buildMs: 60000, color: 0x4a5568 },

    // === Новые производственные ===
    bakery: { name: 'Пекарня', icon: '🥖', w: 2, h: 2, price: 350, buildMs: 35000, color: 0xd69e2e },
    farm: { name: 'Ферма', icon: '🌾', w: 4, h: 4, price: 400, buildMs: 50000, color: 0x68d391 },
    well: { name: 'Колодец', icon: '🪣', w: 1, h: 1, price: 150, buildMs: 20000, color: 0x4299e1 },
    quarry: { name: 'Каменоломня', icon: '⛏️', w: 3, h: 3, price: 600, buildMs: 70000, color: 0x718096 },
    mine: { name: 'Шахта', icon: '🕳️', w: 3, h: 3, price: 900, buildMs: 90000, color: 0x4a5568 },
    oil_rig: { name: 'Нефтяная вышка', icon: '🛢️', w: 4, h: 4, price: 2000, buildMs: 150000, color: 0x2d3748 },
    chemical_plant: { name: 'Химзавод', icon: '🧪', w: 4, h: 4, price: 2500, buildMs: 180000, color: 0x38b2ac },
    steel_mill: { name: 'Сталелитейный', icon: '🏗️', w: 5, h: 5, price: 3000, buildMs: 220000, color: 0xa0aec0 },
    electronics_factory: { name: 'Электроника', icon: '💠', w: 4, h: 4, price: 4000, buildMs: 280000, color: 0x63b3ed },
    car_factory: { name: 'Автозавод', icon: '🚗', w: 5, h: 5, price: 5000, buildMs: 350000, color: 0xe53e3e },
    plane_factory: { name: 'Авиастроение', icon: '✈️', w: 6, h: 6, price: 8000, buildMs: 450000, color: 0x4299e1 },
    nanotech_lab: { name: 'Нанотехнологии', icon: '🔬', w: 4, h: 4, price: 10000, buildMs: 500000, color: 0xb794f4 },

    // === Новые склады ===
    silo: { name: 'Силос', icon: '🌽', w: 2, h: 2, price: 400, buildMs: 40000, color: 0xd69e2e },
    tank_farm: { name: 'Резервуары', icon: '🛢️', w: 3, h: 3, price: 900, buildMs: 80000, color: 0x2d3748 },
    mega_warehouse: { name: 'Мегасклад', icon: '🏢', w: 4, h: 4, price: 2500, buildMs: 200000, color: 0x4a5568 },

    // === Энергия ===
    windmill: { name: 'Мельница', icon: '🌬️', w: 2, h: 2, price: 300, buildMs: 40000, color: 0xe2e8f0 },
    water_wheel: { name: 'Водяное колесо', icon: '💧', w: 2, h: 2, price: 400, buildMs: 50000, color: 0x4299e1 },
    steam_engine: { name: 'Паровая машина', icon: '🚂', w: 3, h: 3, price: 800, buildMs: 80000, color: 0x718096 },
    generator: { name: 'Генератор', icon: '⚡', w: 3, h: 3, price: 1200, buildMs: 100000, color: 0xffd700 },
    solar_panel: { name: 'Солнечные панели', icon: '☀️', w: 4, h: 4, price: 2500, buildMs: 150000, color: 0xf6ad55 },
    nuclear_plant: { name: 'АЭС', icon: '☢️', w: 5, h: 5, price: 8000, buildMs: 400000, color: 0x48bb78 },
    fusion_reactor: { name: 'Термоядерный реактор', icon: '🌟', w: 6, h: 6, price: 20000, buildMs: 800000, color: 0xb794f4 },

    // === Наука ===
    library: { name: 'Библиотека', icon: '📚', w: 2, h: 2, price: 500, buildMs: 60000, color: 0x8b5a2b },
    university: { name: 'Университет', icon: '🎓', w: 3, h: 3, price: 1500, buildMs: 120000, color: 0x553c9a },
    observatory: { name: 'Обсерватория', icon: '🔭', w: 3, h: 3, price: 3000, buildMs: 200000, color: 0x2d3748 },
    data_center: { name: 'Дата-центр', icon: '💻', w: 4, h: 4, price: 5000, buildMs: 300000, color: 0x1a365d },
    ai_core: { name: 'Ядро ИИ', icon: '🧠', w: 5, h: 5, price: 15000, buildMs: 600000, color: 0xb794f4 },

    // === Оборона ===
    wall: { name: 'Стена', icon: '🧱', w: 1, h: 1, price: 100, buildMs: 15000, color: 0x718096 },
    tower: { name: 'Башня', icon: '🗼', w: 2, h: 2, price: 400, buildMs: 50000, color: 0x4a5568 },
    barracks: { name: 'Казармы', icon: '⚔️', w: 3, h: 3, price: 800, buildMs: 90000, color: 0x9b2c2c },
    bunker: { name: 'Бункер', icon: '🏰', w: 3, h: 3, price: 2000, buildMs: 150000, color: 0x2d3748 },
    shield_generator: { name: 'Генератор щита', icon: '🛡️', w: 4, h: 4, price: 10000, buildMs: 400000, color: 0x63b3ed },

    // === Декор ===
    fountain: { name: 'Фонтан', icon: '⛲', w: 2, h: 2, price: 200, buildMs: 30000, color: 0x4299e1 },
    garden: { name: 'Сад', icon: '🌸', w: 3, h: 3, price: 350, buildMs: 40000, color: 0x68d391 },
    statue: { name: 'Статуя', icon: '🗿', w: 2, h: 2, price: 500, buildMs: 50000, color: 0xa0aec0 },
    lamp: { name: 'Фонарь', icon: '💡', w: 1, h: 1, price: 80, buildMs: 10000, color: 0xffd700 },

    // === Особые ===
    market_stall: { name: 'Торговая лавка', icon: '🏪', w: 2, h: 2, price: 300, buildMs: 40000, color: 0xd69e2e },
    bank: { name: 'Банк', icon: '🏦', w: 3, h: 3, price: 1500, buildMs: 150000, color: 0x2b6cb0 },
    spaceport: { name: 'Космодром', icon: '🚀', w: 6, h: 6, price: 30000, buildMs: 1000000, color: 0x553c9a },
};

export const RECIPES: Partial<Record<BuildingType, Recipe>> = {
    furnace: { in: { stone: 2 }, out: { brick: 1 }, ms: 15000, energy: 0 },
    sawmill: { in: { wood: 2 }, out: { plank: 1 }, ms: 12000, energy: 0 },
    smelter: { in: { iron: 2, wood: 1 }, out: { ingot: 1 }, ms: 30000, energy: 1 },
    glassworks: { in: { stone: 2, water: 1 }, out: { glass: 1 }, ms: 18000, energy: 1 },
    workshop: { in: { ingot: 1, wood: 2 }, out: { tools: 1 }, ms: 45000, energy: 2 },
    lab: { in: { glass: 1, ingot: 1 }, out: { circuit: 1 }, ms: 25000, energy: 2 },
    megafurnace: { in: { stone: 6, wood: 2 }, out: { brick: 4 }, ms: 20000, energy: 1 },
};

export const TERMINAL_CELL = { x: 0, y: -3 };
export const BOOST_SLOTS = 2;

export const QUESTS: Quest[] = [
    { id: 'q1', title: 'Разрушь 3 узла', hint: 'ПКМ по ресурсу — удар', kind: 'break', target: 3, money: 100, xp: 20 },
    { id: 'q2', title: 'Подбери 5 выпавших', hint: 'Наступи на рассыпанный ресурс', kind: 'pickup', target: 5, money: 100, xp: 20 },
    { id: 'q3', title: 'Построй печь', hint: 'Панель снизу → Печь', kind: 'build', building: 'furnace', target: 1, money: 150, xp: 20 },
    { id: 'q4', title: 'Произведи 3 кирпича', hint: 'Клик по зданию → Внести сырьё', kind: 'produce', item: 'brick', target: 3, money: 200, xp: 30 },
    { id: 'q5', title: 'Купи разрушителя', hint: 'Он ломает узлы сам', kind: 'breaker', target: 1, money: 150, xp: 30 },
    { id: 'q6', title: 'Купи носильщика', hint: 'Он носит ресурсы в здания и на склад', kind: 'hauler', target: 1, money: 150, xp: 30 },
    { id: 'q7', title: 'Поставь буст в здание', hint: 'Купи буст на рынке → внутрь здания', kind: 'boost', target: 1, money: 250, xp: 40 },
    { id: 'q8', title: 'Изучи Лесозаготовку', hint: '🔬 Дерево исследований · нужны 25🌲', kind: 'techs', target: 1, money: 300, xp: 40 },
    { id: 'q9', title: 'Проложи 10 конвейеров', hint: 'Ур.2 → 🔗 Лента · тяни мышкой', kind: 'belts', target: 10, money: 300, xp: 50 },
    { id: 'q10', title: 'Экспортируй 12 по ленте', hint: 'Лента от печи → в терминал 📡', kind: 'exported', target: 12, money: 400, xp: 60 },
    { id: 'q11', title: 'Сохрани 60 ресурсов', hint: 'Построй 🧰/📦 и складируй по 100 в ячейку', kind: 'stored', target: 60, money: 400, xp: 60 },
    { id: 'q12', title: 'Расширь остров до 38', hint: 'Кнопка 🗺 Расширить в левой панели', kind: 'radius', target: 38, money: 800, xp: 80 },
    { id: 'q13', title: 'Изучи 6 технологий', hint: 'Стекло → Механика → Логистика', kind: 'techs', target: 6, money: 900, xp: 90 },
    { id: 'q14', title: 'Накопи 12000 монет', hint: 'Продавай микросхемы и инструменты', kind: 'money', target: 12000, money: 1200, xp: 120 },
    { id: 'q15', title: 'Заверши Мегапроект', hint: 'Финальная технология в дереве', kind: 'techs', target: 12, money: 0, xp: 0 },
];