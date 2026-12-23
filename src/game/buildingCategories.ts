import type { BuildingType, Recipe } from './types';

export type BuildingCategory = 'production' | 'storage' | 'energy' | 'science' | 'defense' | 'decor' | 'special';

export const BUILDING_CATEGORIES: Record<BuildingCategory, { name: string; icon: string; color: string }> = {
    production: { name: 'Производство', icon: '🏭', color: '#f6ad55' },
    storage: { name: 'Хранение', icon: '📦', color: '#4fd1c5' },
    energy: { name: 'Энергия', icon: '⚡', color: '#ffd700' },
    science: { name: 'Наука', icon: '🔬', color: '#b794f4' },
    defense: { name: 'Оборона', icon: '🛡️', color: '#ff8a8a' },
    decor: { name: 'Декор', icon: '🌸', color: '#7ef0b2' },
    special: { name: 'Особые', icon: '🌟', color: '#ff5ea8' },
};

export const BUILDING_CATEGORY_MAP: Record<BuildingType, BuildingCategory> = {
    // Производство
    furnace: 'production', sawmill: 'production', glassworks: 'production', lab: 'production',
    smelter: 'production', workshop: 'production', megafurnace: 'production',
    bakery: 'production', farm: 'production', well: 'production', quarry: 'production',
    mine: 'production', oil_rig: 'production', chemical_plant: 'production', steel_mill: 'production',
    electronics_factory: 'production', car_factory: 'production', plane_factory: 'production', nanotech_lab: 'production',
    // Хранение
    store1: 'storage', warehouse: 'storage', store9: 'storage',
    silo: 'storage', tank_farm: 'storage', mega_warehouse: 'storage',
    // Энергия
    windmill: 'energy', water_wheel: 'energy', steam_engine: 'energy', generator: 'energy',
    solar_panel: 'energy', nuclear_plant: 'energy', fusion_reactor: 'energy',
    // Наука
    library: 'science', university: 'science', observatory: 'science', data_center: 'science', ai_core: 'science',
    // Оборона
    wall: 'defense', tower: 'defense', barracks: 'defense', bunker: 'defense', shield_generator: 'defense',
    // Декор
    fountain: 'decor', garden: 'decor', statue: 'decor', lamp: 'decor',
    // Особые
    market_stall: 'special', bank: 'special', spaceport: 'special',
};