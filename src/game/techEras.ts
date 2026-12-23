import type { TechId } from './types';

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
    fire: 'stone',
    logging: 'stone',
    masonry: 'stone',
    pottery: 'stone',
    hydraulics: 'stone',
    agriculture: 'stone',

    bronze_work: 'bronze',
    glassmaking: 'bronze',
    mechanics: 'bronze',
    wheel: 'bronze',
    logistics1: 'bronze',
    writing: 'bronze',
    sailing: 'bronze',

    iron_work: 'iron',
    electronics: 'iron',
    geology: 'iron',
    construction: 'iron',
    currency: 'iron',
    trade1: 'iron',
    mathematics: 'iron',

    steam: 'industrial',
    chemistry: 'industrial',
    factory: 'industrial',
    banking: 'industrial',
    railway: 'industrial',
    industry: 'industrial',
    automation: 'industrial',

    electricity: 'electric',
    combustion: 'electric',
    mass_production: 'electric',
    radio: 'electric',
    flight: 'electric',
    fortification: 'electric',

    computers: 'digital',
    internet: 'digital',
    robotics: 'digital',
    ai: 'digital',
    nanotech: 'digital',
    solar: 'digital',

    rocketry: 'cosmic',
    nuclear: 'cosmic',
    satellites: 'cosmic',
    fusion: 'cosmic',
    space_station: 'cosmic',
    megaproject: 'cosmic',
};

export const ERA_BY_TIER: EraId[] = ['stone', 'bronze', 'iron', 'industrial', 'electric', 'digital', 'cosmic'];

export function eraOf(id: TechId): Era {
    const eraId = TECH_ERA_MAP[id] ?? 'stone';
    return ERAS.find((e) => e.id === eraId) ?? ERAS[0];
}