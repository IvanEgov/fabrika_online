export type ResourceType = 'wood' | 'stone' | 'iron' | 'food' | 'water' | 'animal';
export type ProductType = 'brick' | 'ingot' | 'tools' | 'plank' | 'glass' | 'circuit';
export type BoostType = 'boost_speed' | 'boost_yield' | 'boost_eff';
export type ItemType = ResourceType | ProductType | BoostType;
export type BuildingType =
    // Производство (существующие)
    | 'furnace' | 'sawmill' | 'glassworks' | 'lab' | 'smelter' | 'workshop' | 'megafurnace'
    // Хранение (существующие)
    | 'store1' | 'warehouse' | 'store9'
    // Новые производственные
    | 'bakery' | 'farm' | 'well' | 'quarry' | 'mine' | 'oil_rig' | 'chemical_plant' | 'steel_mill'
    | 'electronics_factory' | 'car_factory' | 'plane_factory' | 'nanotech_lab'
    // Новые склады
    | 'silo' | 'tank_farm' | 'mega_warehouse'
    // Энергия
    | 'windmill' | 'water_wheel' | 'steam_engine' | 'generator' | 'solar_panel' | 'nuclear_plant' | 'fusion_reactor'
    // Наука
    | 'library' | 'university' | 'observatory' | 'data_center' | 'ai_core'
    // Оборона
    | 'wall' | 'tower' | 'barracks' | 'bunker' | 'shield_generator'
    // Декор
    | 'fountain' | 'garden' | 'statue' | 'lamp'
    // Особые
    | 'market_stall' | 'bank' | 'spaceport';

export type RobotKind = 'breaker' | 'hauler';
export type PlayMode = 'move' | 'break';
export type Dir = 'N' | 'E' | 'S' | 'W';
export type Turn = 'left' | 'straight' | 'right';
export type SkillKey =
    | 'power' | 'mining_speed' | 'craft_speed' | 'yield_boost' | 'energy_eff'
    | 'furnace_master' | 'smelter_master' | 'lab_master' | 'auto_boost' | 'overclock'
    | 'speed' | 'robot_speed' | 'carry_capacity' | 'belt_speed' | 'belt_capacity'
    | 'robot_count' | 'pathfinding' | 'storage_eff' | 'logistics_master' | 'teleport'
    | 'trade' | 'haggle' | 'market_insight' | 'tax_free' | 'investment'
    | 'bulk_buy' | 'export_master' | 'quest_reward' | 'research_fund' | 'island_tycoon'
    | 'research_speed' | 'xp_boost' | 'discovery' | 'blueprint' | 'innovation'
    | 'defense' | 'wall_master' | 'trap_master' | 'guard_robots' | 'alertness';

export type Skills = Record<SkillKey, number>;
export type TechId =
    // Камень
    | 'logging' | 'masonry' | 'hydraulics' | 'fire' | 'pottery' | 'agriculture'
    // Бронза
    | 'glassmaking' | 'mechanics' | 'logistics1' | 'bronze_work' | 'wheel' | 'writing' | 'sailing'
    // Железо
    | 'electronics' | 'geology' | 'trade1' | 'iron_work' | 'construction' | 'currency' | 'mathematics'
    // Индустриальная
    | 'automation' | 'industry' | 'steam' | 'railway' | 'chemistry' | 'banking' | 'factory'
    // Электрическая
    | 'electricity' | 'radio' | 'combustion' | 'mass_production' | 'flight'
    // Цифровая
    | 'computers' | 'internet' | 'robotics' | 'ai'
    // Космическая
    | 'rocketry' | 'satellites' | 'space_station' | 'megaproject';

export interface Tech {
    id: TechId;
    name: string;
    icon: string;
    tier: number;
    slot: number;
    req: TechId[];
    money: number;
    cost: Partial<Record<ItemType, number>>;
    ms: number;
    desc: string;
    effects: string[];
}

export interface Research {
    id: TechId;
    startedAt: number;
    ms: number;
}

export type Tool =
    | { kind: 'build'; type: BuildingType }
    | { kind: 'belt' }
    | { kind: 'splitter' }
    | { kind: 'demolish' }
    | null;

export interface Coord { x: number; y: number; }

export interface Belt { dir: Dir; item: ItemType | null; stuck: number; filter: ItemType | null; }

export interface Splitter {
    dir: Dir;
    item: ItemType | null;
    stuck: number;
    filter: ItemType | null;
    outFilters: Record<Turn, ItemType | null>;
    priority: Turn[];
}

export interface StoreSlot { filter: ItemType | null; item: ItemType | null; n: number; }

export interface ResourceNode { id: string; type: ResourceType; x: number; y: number; hp: number; maxHp: number; }
export interface Drop { id: string; type: ResourceType; x: number; y: number; ox: number; oy: number; expiresAt: number; }
export interface Robot { id: string; kind: RobotKind; }

export interface Building {
    id: string;
    type: BuildingType;
    x: number;
    y: number;
    startedAt: number;
    buildMs: number;
    builtNotified: boolean;
    cycleStartedAt: number | null;
    input: Partial<Record<ItemType, number>>;
    output: Partial<Record<ItemType, number>>;
    boosts: (BoostType | null)[];
    slots?: StoreSlot[];
}

export interface Recipe {
    in: Partial<Record<ItemType, number>>;
    out: Partial<Record<ItemType, number>>;
    ms: number;
    energy: number;
}

export interface Stats {
    broken: number;
    picked: number;
    delivered: number;
    exported: number;
    stored: number;
    produced: Record<ItemType, number>;
    earned: number;
    startedAt: number;
}

export type QuestKind =
    | 'break' | 'pickup' | 'build' | 'produce' | 'earn'
    | 'breaker' | 'hauler' | 'boost' | 'belts' | 'exported' | 'stored'
    | 'radius' | 'techs' | 'level' | 'money';

export interface Quest {
    id: string;
    title: string;
    hint: string;
    kind: QuestKind;
    item?: ItemType;
    building?: BuildingType;
    target: number;
    money: number;
    xp: number;
}