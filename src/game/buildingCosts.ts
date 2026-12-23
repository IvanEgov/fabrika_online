import type { BuildingType } from './types';

export interface ExtraCost {
    frame: number;
    glue: number;
    tools: number;
}

const ZERO: ExtraCost = { frame: 0, glue: 0, tools: 0 };

/**
 * Дополнительные материалы для постройки.
 * Базовая цепочка (Лесничий → Лесопилка → Каркасная) не требует ничего,
 * иначе первый каркас невозможно получить.
 */
export function extraCost(type: BuildingType): ExtraCost {
    switch (type) {
        case 'forester':
        case 'farm':
        case 'well':
        case 'quarry':
        case 'ranch':
        case 'compost':
        case 'bakery':
        case 'sawmill':
        case 'furnace':
        case 'frame_shop':
        case 'charcoal_kiln':
        case 'store1':
        case 'wall':
        case 'lamp':
            return ZERO;

        case 'glassworks':
        case 'silo':
        case 'warehouse':
        case 'windmill':
        case 'water_wheel':
        case 'fountain':
        case 'garden':
            return { frame: 1, glue: 0, tools: 0 };

        case 'smelter':
        case 'workshop':
        case 'lab':
        case 'mine':
        case 'coal_mine':
        case 'oil_rig':
        case 'glue_factory':
        case 'chemical_plant':
        case 'steam_engine':
        case 'arsenal':
        case 'store9':
        case 'tank_farm':
        case 'library':
        case 'statue':
        case 'market_stall':
            return { frame: 2, glue: 0, tools: 0 };

        case 'generator':
        case 'solar_panel':
        case 'tower':
        case 'university':
            return { frame: 2, glue: 1, tools: 0 };

        case 'barracks':
        case 'bunker':
        case 'uranium_mine':
        case 'observatory':
        case 'megafurnace':
            return { frame: 3, glue: 1, tools: 0 };

        case 'steel_mill':
        case 'electronics_factory':
        case 'mega_warehouse':
            return { frame: 4, glue: 1, tools: 0 };

        case 'car_factory':
        case 'nanotech_lab':
        case 'nuclear_plant':
        case 'data_center':
        case 'bank':
            return { frame: 6, glue: 2, tools: 2 };

        case 'plane_factory':
        case 'ai_core':
        case 'shield_generator':
            return { frame: 8, glue: 3, tools: 3 };

        case 'fusion_reactor':
        case 'spaceport':
            return { frame: 10, glue: 4, tools: 4 };

        default:
            return ZERO;
    }
}

export function extraCostLabel(type: BuildingType): string {
    const c = extraCost(type);
    const parts: string[] = [];
    if (c.frame) parts.push(c.frame + '🔲');
    if (c.glue) parts.push(c.glue + '🩹');
    if (c.tools) parts.push(c.tools + '🛠️');
    return parts.length ? parts.join(' · ') : '';
}