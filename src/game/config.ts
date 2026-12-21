import type { ItemType, ResourceType, BoostType, BuildingType, Recipe, Quest, RobotKind } from './types';

export const TILE_SIZE = 20;
export const MAP_RADIUS = 32;
export const MOVE_SPEED = 210;
export const HIT_MS = 480;
export const PICK_RADIUS = 0.75;

export const ENERGY_REGEN_MS = 45000;
export const BASE_MAX_ENERGY = 10;
export const WAREHOUSE_ENERGY = 5;
export const ENERGY_PACK = { amount: 5, price: 60 };
export const MARKET_SPREAD = 1.15;
export const BUFFER_CAP = 12;

export const NODE_TARGET = 44;
export const NODE_SPAWN_MS = 3500;
export const DROP_TTL = 180000;
export const DROP_CAP = 140;

export const ROBOTS: Record<RobotKind, { name: string; icon: string; badge: string; color: number; basePrice: number; growth: number; max: number; speed: number; actMs: number; carry: number }> = {
    breaker: { name: 'Разрушитель', icon: '🤖', badge: '⛏️', color: 0x9b2c2c, basePrice: 180, growth: 1.55, max: 5, speed: 140, actMs: 1100, carry: 0 },
    hauler: { name: 'Носильщик', icon: '🤖', badge: '📦', color: 0x2c5282, basePrice: 160, growth: 1.5, max: 6, speed: 165, actMs: 450, carry: 3 },
};

export const ITEMS: Record<ItemType, { name: string; icon: string; color: number; basePrice: number }> = {
    wood: { name: 'Дерево', icon: '🌲', color: 0x8b5a2b, basePrice: 8 },
    stone: { name: 'Камень', icon: '🪨', color: 0x8a8f98, basePrice: 10 },
    iron: { name: 'Железо', icon: '⛏️', color: 0x5a6b82, basePrice: 25 },
    food: { name: 'Еда', icon: '🍎', color: 0xffa500, basePrice: 6 },
    water: { name: 'Вода', icon: '💧', color: 0x4169e1, basePrice: 4 },
    animal: { name: 'Животное', icon: '🐇', color: 0xdeb887, basePrice: 18 },
    brick: { name: 'Кирпич', icon: '🧱', color: 0xd69e2e, basePrice: 30 },
    ingot: { name: 'Слиток', icon: '🔩', color: 0xa0aec0, basePrice: 90 },
    tools: { name: 'Инструменты', icon: '🛠️', color: 0x63b3ed, basePrice: 260 },
    boost_speed: { name: 'Ускоритель', icon: '⚡', color: 0xffd700, basePrice: 220 },
    boost_yield: { name: 'Усилитель', icon: '💎', color: 0xff5ea8, basePrice: 320 },
    boost_eff: { name: 'Эконом-ядро', icon: '🔋', color: 0x7ef0b2, basePrice: 260 },
};

export const RESOURCE_TYPES: ResourceType[] = ['wood', 'stone', 'iron', 'food', 'water', 'animal'];
export const PRODUCT_TYPES: ItemType[] = ['brick', 'ingot', 'tools'];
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
    furnace: { name: 'Печь', icon: '🔥', w: 2, h: 2, price: 200, buildMs: 30000, color: 0xb7791f },
    warehouse: { name: 'Склад', icon: '📦', w: 2, h: 2, price: 250, buildMs: 30000, color: 0x718096 },
    smelter: { name: 'Плавильня', icon: '⚙️', w: 3, h: 3, price: 400, buildMs: 60000, color: 0xc05621 },
    workshop: { name: 'Мастерская', icon: '🛠️', w: 4, h: 4, price: 500, buildMs: 90000, color: 0x2b6cb0 },
    megafurnace: { name: 'Мега-печь', icon: '🏭', w: 3, h: 3, price: 1200, buildMs: 120000, color: 0x9b2c2c, unlockLevel: 3 },
};

export const RECIPES: Partial<Record<BuildingType, Recipe>> = {
    furnace: { in: { stone: 2 }, out: { brick: 1 }, ms: 15000, energy: 0 },
    smelter: { in: { iron: 2, wood: 1 }, out: { ingot: 1 }, ms: 30000, energy: 1 },
    workshop: { in: { ingot: 1, wood: 2 }, out: { tools: 1 }, ms: 45000, energy: 2 },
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
    { id: 'q6', title: 'Купи носильщика', hint: 'Он носит ресурсы в здания', kind: 'hauler', target: 1, money: 150, xp: 30 },
    { id: 'q7', title: 'Поставь буст в здание', hint: 'Купи буст на рынке → внутрь здания', kind: 'boost', target: 1, money: 250, xp: 40 },
    { id: 'q8', title: 'Накопи 3000 монет', hint: 'Продавай продукцию на рынке', kind: 'money', target: 3000, money: 0, xp: 0 },
];