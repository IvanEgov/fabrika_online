import type { ResourceType } from './types';

export const TILE_SIZE = 20;
export const MAP_RADIUS = 32;
export const MOVE_SPEED = 200;

export const RESOURCES: Record<ResourceType, { name: string; color: number; icon: string; amount: number; mineMs: number }> = {
    wood: { name: 'Дерево', color: 0x8b4513, icon: '🌲', amount: 3, mineMs: 1500 },
    stone: { name: 'Камень', color: 0x808080, icon: '🪨', amount: 5, mineMs: 2000 },
    iron: { name: 'Железо', color: 0x4a5568, icon: '⛏️', amount: 2, mineMs: 2500 },
    food: { name: 'Еда', color: 0xffa500, icon: '🍎', amount: 4, mineMs: 1000 },
    water: { name: 'Вода', color: 0x4169e1, icon: '💧', amount: 5, mineMs: 800 },
    animal: { name: 'Животное', color: 0xdeb887, icon: '🐇', amount: 2, mineMs: 1800 },
};

export const RESOURCE_COUNTS: Record<ResourceType, number> = {
    wood: 15, stone: 12, iron: 8, food: 10, water: 10, animal: 6,
};