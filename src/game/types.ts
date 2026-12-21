export type ResourceType = 'wood' | 'stone' | 'iron' | 'food' | 'water' | 'animal';
export type ProductType = 'brick' | 'ingot' | 'tools';
export type BoostType = 'boost_speed' | 'boost_yield' | 'boost_eff';
export type ItemType = ResourceType | ProductType | BoostType;
export type BuildingType = 'furnace' | 'warehouse' | 'smelter' | 'workshop' | 'megafurnace';
export type RobotKind = 'breaker' | 'hauler';
export type PlayMode = 'move' | 'break';

export interface Coord {
  x: number;
  y: number;
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
}

export interface Drop {
  id: string;
  type: ResourceType;
  x: number;
  y: number;
  ox: number;
  oy: number;
  expiresAt: number;
}

export interface Robot {
  id: string;
  kind: RobotKind;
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
  produced: Record<ItemType, number>;
  earned: number;
  startedAt: number;
}

export type QuestKind = 'break' | 'pickup' | 'build' | 'produce' | 'earn' | 'breaker' | 'hauler' | 'boost' | 'level' | 'money';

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