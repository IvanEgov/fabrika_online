import { create } from 'zustand';
import type { ResourceType } from '../game/types';

interface GameState {
    money: number;
    inventory: Record<ResourceType, number>;
    addResource: (type: ResourceType, n: number) => void;
}

export const useGameStore = create<GameState>((set) => ({
    money: 1000,
    inventory: { wood: 0, stone: 0, iron: 0, food: 0, water: 0, animal: 0 },
    addResource: (type, n) =>
        set((s) => ({ inventory: { ...s.inventory, [type]: s.inventory[type] + n } })),
}));