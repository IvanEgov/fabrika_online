export type ResourceType = 'wood' | 'stone' | 'iron' | 'food' | 'water' | 'animal';
export type ProductType = 'brick' | 'ingot' | 'tools';
export type BoostType = 'boost_speed' | 'boost_yield' | 'boost_eff';
export type ItemType = ResourceType | ProductType | BoostType;
export type BuildingType = 'furnace' | 'store1' | 'warehouse' | 'store9' | 'smelter' | 'workshop' | 'megafurnace';
export type RobotKind = 'breaker' | 'hauler';
export type PlayMode = 'move' | 'break';
export type Dir = 'N' | 'E' | 'S' | 'W';
export type Turn = 'left' | 'straight' | 'right';

export type Tool =
    | { kind: 'build'; type: BuildingType }
    | { kind: 'belt' }
    | { kind: 'splitter' }
    | { kind: 'demolish' }
    | null;

export interface Coord { x: number; y: number; }

export interface Belt {
    dir: Dir;
    item: ItemType | null;
    stuck: number;
    filter: ItemType | null;
}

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
    | 'breaker' | 'hauler' | 'boost' | 'belts' | 'exported' | 'stored' | 'level' | 'money';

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