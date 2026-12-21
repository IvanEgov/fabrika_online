import type { Building, BuildingType, Coord } from './types';
import { BUILDINGS } from './config';
import { isOnIsland, key } from './grid';

export function footprint(type: BuildingType, x: number, y: number): Coord[] {
    const cfg = BUILDINGS[type];
    const cells: Coord[] = [];
    for (let dx = 0; dx < cfg.w; dx++) {
        for (let dy = 0; dy < cfg.h; dy++) {
            cells.push({ x: x + dx, y: y + dy });
        }
    }
    return cells;
}

export function canPlace(type: BuildingType, x: number, y: number, blocked: Set<string>, playerCell: Coord): boolean {
    for (const c of footprint(type, x, y)) {
        if (!isOnIsland(c.x, c.y)) return false;
        if (blocked.has(key(c))) return false;
        if (c.x === playerCell.x && c.y === playerCell.y) return false;
    }
    return true;
}

export function isBuilt(b: Building): boolean {
    return Date.now() >= b.startedAt + b.buildMs;
}