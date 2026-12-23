import type { BuildingType } from './types';

export interface ExtraCost {
    frame: number; // 🪜 Каркасы
    glue: number;  // 🩹 Клей
    tools: number; // 🛠️ Инструменты
}

export const ZERO: ExtraCost = { frame: 0, glue: 0, tools: 0 };

/** Сколько дополнительных материалов нужно для постройки здания. */
export function extraCost(type: BuildingType): ExtraCost {
    switch (type) {
        // 0 — стартовые добывающие и простые переработчики
        case 'forester':
        case 'farm':
        case 'well':
        case 'quarry':
        case 'ranch':
        case 'bakery':   // Бродильня
        case 'compost':
            return ZERO;

        // 1 каркас — лёгкая переработка
        case 'sawmill':
        case 'furnace':
        case 'glassworks':
        case 'windmill':
        case 'water_wheel':
            return { frame: 1, glue: 0, tools: 0 };

        // 2 каркаса — средняя промышленность
        case 'smelter':
        case 'workshop':
        case 'lab':
        case 'mine':
        case 'oil_rig':
        case 'frame_shop':
        case 'glue_factory':
        case 'chemical_plant':
        case 'steam_engine':
        case 'arsenal':
        case 'coal_mine':
            return { frame: 2, glue: 0, tools: 0 };

        // 2 каркаса + 1 клей — силовые установки
        case 'generator':
        case 'solar_panel':
        case 'tower':
            return { frame: 2, glue: 1, tools: 0 };

        // 3 каркаса + 1 клей — крупные оборонные
        case 'barracks':
        case 'bunker':
        case 'uranium_mine':
            return { frame: 3, glue: 1, tools: 0 };

        // 4 каркаса + 1 клей — тяжёлая промышленность
        case 'steel_mill':
        case 'electronics_factory':
            return { frame: 4, glue: 1, tools: 0 };

        // 6 каркасов + 2 клея + 2 инструментов — продвинутые производства
        case 'car_factory':
        case 'nanotech_lab':
        case 'nuclear_plant':
            return { frame: 6, glue: 2, tools: 2 };

        // 8 каркасов + 3 клея + 3 инструментов — авиация
        case 'plane_factory':
            return { frame: 8, glue: 3, tools: 3 };

        // 10 каркасов + 4 клея + 4 инструментов — мегапроекты
        case 'fusion_reactor':
        case 'spaceport':
            return { frame: 10, glue: 4, tools: 4 };

        // Остальное (склады, декор, особые, наука) — по умолчанию
        default:
            return ZERO;
    }
}

/** Текст стоимости для UI */
export function extraCostLabel(type: BuildingType): string {
    const c = extraCost(type);
    const parts: string[] = [];
    if (c.frame) parts.push(c.frame + '🪜');
    if (c.glue) parts.push(c.glue + '🩹');
    if (c.tools) parts.push(c.tools + '🛠️');
    return parts.length ? parts.join(' · ') : '';
}