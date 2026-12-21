import type { Belt, Building, BuildingType, Coord, Splitter, TechId } from './types';
import { BUILDINGS } from './config';
import { isOnIsland, key } from './grid';
import { buildingTech, TECH_BY_ID } from './techs';

export function footprint(type: BuildingType, x: number, y: number): Coord[] {
    const cfg = BUILDINGS[type];
    const cells: Coord[] = [];
    for (let dx = 0; dx < cfg.w; dx++) {
        for (let dy = 0; dy < cfg.h; dy++) cells.push({ x: x + dx, y: y + dy });
    }
    return cells;
}

export function isBuilt(b: Building): boolean {
    return Date.now() >= b.startedAt + b.buildMs;
}

export function canPlace(
    type: BuildingType, x: number, y: number,
    blocked: Set<string>, playerCell: Coord, radius: number,
): boolean {
    for (const c of footprint(type, x, y)) {
        if (!isOnIsland(c.x, c.y, radius)) return false;
        if (blocked.has(key(c))) return false;
        if (c.x === playerCell.x && c.y === playerCell.y) return false;
    }
    return true;
}

export function placementIssue(
    type: BuildingType, x: number, y: number,
    blocked: Set<string>, playerCell: Coord, radius: number,
    money: number, level: number,
    belts: Record<string, Belt>, splitters: Record<string, Splitter>,
    terminal: Coord, techs: TechId[],
): string | null {
    const cfg = BUILDINGS[type];
    const need = buildingTech(type);
    if (need && !techs.includes(need)) return 'нужна технология «' + TECH_BY_ID[need].name + '»';
    if (cfg.unlockLevel && level < cfg.unlockLevel) return 'откроется на ур. ' + cfg.unlockLevel;
    if (money < cfg.price) return 'мало монет · нужно ' + cfg.price + ' 💰';

    const cells = footprint(type, x, y);
    for (const c of cells) {
        if (!isOnIsland(c.x, c.y, radius)) return 'край острова';
        if (c.x === terminal.x && c.y === terminal.y) return 'здесь терминал 📡';
    }
    for (const c of cells) {
        if (c.x === playerCell.x && c.y === playerCell.y) return 'ты стоишь здесь';
        if (blocked.has(key(c))) return 'занято зданием или ресурсом';
    }
    for (const c of cells) {
        const k = key(c);
        if (belts[k] || splitters[k]) return 'мешает лента / тройник';
    }
    return null;
}