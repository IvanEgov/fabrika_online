import type { Belt, Building, BuildingType, Coord, Splitter, TechId } from './types';
import { BUILDINGS, RECIPES, TERMINAL_CELL } from './config';
import { isOnIsland, key } from './grid';
import { buildingTech, TECH_BY_ID } from './techs';

export function footprint(type: BuildingType, x: number, y: number): Coord[] {
    const cfg = BUILDINGS[type];
    const out: Coord[] = [];
    for (let dx = 0; dx < cfg.w; dx++) {
        for (let dy = 0; dy < cfg.h; dy++) out.push({ x: x + dx, y: y + dy });
    }
    return out;
}

export function isBuilt(b: Building): boolean {
    return Date.now() >= b.startedAt + b.buildMs;
}

export function buildingAt(buildings: Building[], x: number, y: number): Building | null {
    for (const b of buildings) {
        if (x < b.x || y < b.y) continue;
        if (footprint(b.type, b.x, b.y).some((c) => c.x === x && c.y === y)) return b;
    }
    return null;
}

/**
 * Проверка места постройки. `price` — уже посчитанная цена со скидкой,
 * `money` — доступные монеты. Раньше сюда передавали цену вместо денег,
 * из-за чего при любой скидке стройка блокировалась «не хватает монет».
 */
export function placementIssue(
    type: BuildingType,
    x: number,
    y: number,
    blocked: Set<string>,
    playerCell: Coord,
    radius: number,
    money: number,
    level: number,
    belts: Record<string, Belt>,
    splitters: Record<string, Splitter>,
    terminal: Coord,
    techs: TechId[],
    price: number,
): string | null {
    const cfg = BUILDINGS[type];
    if (!cfg) return 'неизвестное здание';
    if (cfg.unlockLevel && level < cfg.unlockLevel) return 'нужен уровень ' + cfg.unlockLevel;

    const gate = buildingTech(type);
    if (gate && !techs.includes(gate)) {
        const t = TECH_BY_ID[gate];
        return 'нужна технология ' + (t ? t.name : gate);
    }

    const cells = footprint(type, x, y);
    for (const c of cells) {
        if (!isOnIsland(c.x, c.y, radius)) return 'край острова';
        if (c.x === terminal.x && c.y === terminal.y) return 'здесь терминал';
        if (c.x === TERMINAL_CELL.x && c.y === TERMINAL_CELL.y) return 'здесь терминал';
        const k = key(c);
        if (blocked.has(k)) return 'занято ресурсом или зданием';
        if (belts[k] || splitters[k]) return 'занято конвейером';
        if (c.x === playerCell.x && c.y === playerCell.y) return 'ты стоишь здесь';
    }

    if (money < price) return 'мало монет · нужно ' + price + ' 💰';
    return null;
}

export function recipeOf(type: BuildingType) {
    return RECIPES[type] ?? null;
}