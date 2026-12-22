import type { TechId, ItemType } from './types';

export type EraId = 'stone' | 'bronze' | 'iron' | 'industrial' | 'electric' | 'digital' | 'cosmic';

export interface Era {
    id: EraId;
    name: string;
    icon: string;
    color: string;
    order: number;
}

export const ERAS: Era[] = [
    { id: 'stone', name: 'Эпоха Камня', icon: '🪨', color: '#8a8f98', order: 0 },
    { id: 'bronze', name: 'Эпоха Бронзы', icon: '🥉', color: '#cd7f32', order: 1 },
    { id: 'iron', name: 'Эпоха Железа', icon: '⚙️', color: '#a0aec0', order: 2 },
    { id: 'industrial', name: 'Индустриальная', icon: '🏭', color: '#b7791f', order: 3 },
    { id: 'electric', name: 'Электрическая', icon: '⚡', color: '#ffd700', order: 4 },
    { id: 'digital', name: 'Цифровая', icon: '💠', color: '#63b3ed', order: 5 },
    { id: 'cosmic', name: 'Космическая', icon: '🚀', color: '#b794f4', order: 6 },
];

export const TECH_ERA_MAP: Record<TechId, EraId> = {
    // Камень
    logging: 'stone', masonry: 'stone', hydraulics: 'stone',
    fire: 'stone', pottery: 'stone', agriculture: 'stone',
    // Бронза
    glassmaking: 'bronze', mechanics: 'bronze', logistics1: 'bronze',
    bronze_work: 'bronze', wheel: 'bronze', writing: 'bronze', sailing: 'bronze',
    // Железо
    electronics: 'iron', geology: 'iron', trade1: 'iron',
    iron_work: 'iron', construction: 'iron', currency: 'iron', mathematics: 'iron',
    // Индустриальная
    automation: 'industrial', industry: 'industrial',
    steam: 'industrial', railway: 'industrial', chemistry: 'industrial',
    banking: 'industrial', factory: 'industrial',
    // Электрическая
    electricity: 'electric', radio: 'electric', combustion: 'electric',
    mass_production: 'electric', flight: 'electric',
    // Цифровая
    computers: 'digital', internet: 'digital', robotics: 'digital', ai: 'digital',
    // Космическая
    rocketry: 'cosmic', satellites: 'cosmic', space_station: 'cosmic',
    megaproject: 'cosmic',
};