export type ResourceType = 'wood' | 'stone' | 'iron' | 'food' | 'water' | 'animal';

export interface Coord {
  x: number;
  y: number;
}

export interface ResourceNode {
  id: string;
  type: ResourceType;
  x: number;
  y: number;
  amount: number;
}