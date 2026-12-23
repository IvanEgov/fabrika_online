export type ResourceType = 'wood' | 'stone' | 'iron' | 'food' | 'water' | 'animal';

export type ProductType =
    | 'plank' | 'brick' | 'glass' | 'ingot' | 'oil' | 'plastic'
    | 'steel' | 'tools' | 'circuit' | 'chip' | 'car' | 'plane' | 'nanite'
    | 'acid' | 'glue' | 'frame' | 'fertilizer' | 'coal' | 'uranium' | 'ammo';

export type BoostType = 'boost_speed' | 'boost_yield' | 'boost_eff';
export type ItemType = ResourceType | ProductType | BoostType;

export type BuildingType =
    | 'farm' | 'well' | 'quarry' | 'mine' | 'oil_rig'
    | 'furnace' | 'sawmill' | 'bakery' | 'smelter' | 'glassworks' | 'workshop' | 'lab' | 'megafurnace'
    | 'chemical_plant' | 'steel_mill' | 'electronics_factory' | 'car_factory' | 'nanotech_lab' | 'plane_factory'
    | 'forester' | 'ranch' | 'compost' | 'glue_factory' | 'frame_shop'
    | 'coal_mine' | 'uranium_mine' | 'charcoal_kiln' | 'arsenal'
    | 'store1' | 'silo' | 'warehouse' | 'tank_farm' | 'bunker' | 'store9' | 'mega_warehouse'
    | 'windmill' | 'water_wheel' | 'steam_engine' | 'generator' | 'solar_panel' | 'shield_generator'
    | 'nuclear_plant' | 'fusion_reactor'
    | 'library' | 'university' | 'observatory' | 'data_center' | 'ai_core'
    | 'wall' | 'tower' | 'barracks'
    | 'fountain' | 'garden' | 'statue' | 'lamp'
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
    | 'fire' | 'logging' | 'masonry' | 'pottery' | 'hydraulics' | 'agriculture'
    | 'bronze_work' | 'glassmaking' | 'mechanics' | 'wheel' | 'logistics1' | 'writing' | 'sailing'
    | 'iron_work' | 'electronics' | 'geology' | 'construction' | 'currency' | 'trade1' | 'mathematics'
    | 'steam' | 'chemistry' | 'factory' | 'banking' | 'railway' | 'industry' | 'automation'
    | 'electricity' | 'combustion' | 'mass_production' | 'radio' | 'flight' | 'fortification'
    | 'computers' | 'internet' | 'robotics' | 'ai' | 'nanotech' | 'solar'
    | 'rocketry' | 'nuclear' | 'satellites' | 'fusion' | 'space_station' | 'megaproject';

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

export interface Research { id: TechId; startedAt: number; ms: number; }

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
    extraSpent?: Partial<Record<'frame' | 'glue' | 'tools', number>>;  // ← ДОБАВИТЬ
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
    extraSpent?: Partial<Record<'frame' | 'glue' | 'tools', number>>;
    nextFuelConsumeAt: number | null; // <-- ДОБАВИТЬ ЭТО
}