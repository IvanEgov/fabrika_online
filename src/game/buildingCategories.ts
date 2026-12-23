import type { BuildingType } from './types';

export type BuildingCategory = 'extract' | 'production' | 'storage' | 'energy' | 'science' | 'defense' | 'decor' | 'special';

export const BUILDING_CATEGORIES: Record<BuildingCategory, { name: string; icon: string; color: string }> = {
    extract: { name: 'Добыча', icon: '⛏️', color: '#d69e2e' },
    production: { name: 'Производство', icon: '🏭', color: '#f6ad55' },
    storage: { name: 'Хранение', icon: '📦', color: '#4fd1c5' },
    energy: { name: 'Энергия', icon: '⚡', color: '#ffd700' },
    science: { name: 'Наука', icon: '🔬', color: '#b794f4' },
    defense: { name: 'Оборона', icon: '🛡️', color: '#ff8a8a' },
    decor: { name: 'Декор', icon: '🌸', color: '#7ef0b2' },
    special: { name: 'Особые', icon: '🌟', color: '#ff5ea8' },
};

export const BUILDING_CATEGORY_MAP: Record<BuildingType, BuildingCategory> = {
    forester: 'extract', farm: 'extract', well: 'extract', quarry: 'extract',
    coal_mine: 'extract', mine: 'extract', uranium_mine: 'extract', oil_rig: 'extract', ranch: 'extract',
    compost: 'production', sawmill: 'production', charcoal_kiln: 'production', furnace: 'production',
    bakery: 'production', smelter: 'production', glassworks: 'production', frame_shop: 'production',
    workshop: 'production', lab: 'production', glue_factory: 'production', megafurnace: 'production',
    chemical_plant: 'production', steel_mill: 'production', arsenal: 'production',
    electronics_factory: 'production', car_factory: 'production', nanotech_lab: 'production', plane_factory: 'production',
    store1: 'storage', silo: 'storage', warehouse: 'storage', tank_farm: 'storage',
    bunker: 'storage', store9: 'storage', mega_warehouse: 'storage',
    windmill: 'energy', water_wheel: 'energy', steam_engine: 'energy', generator: 'energy',
    solar_panel: 'energy', shield_generator: 'energy', nuclear_plant: 'energy', fusion_reactor: 'energy',
    library: 'science', university: 'science', observatory: 'science', data_center: 'science', ai_core: 'science',
    wall: 'defense', tower: 'defense', barracks: 'defense',
    fountain: 'decor', garden: 'decor', statue: 'decor', lamp: 'decor',
    market_stall: 'special', bank: 'special', spaceport: 'special',
};