import type { Coord, ResourceNode, ResourceType } from './types';
import { RESOURCES, RESOURCE_COUNTS, MAP_RADIUS } from './config';
import { isOnIsland } from './grid';

export function generateResources(): ResourceNode[] {
    const cells: Coord[] = [];
    const halfWidth = Math.ceil(MAP_RADIUS * Math.sqrt(3) / 2);
    for (let x = -halfWidth; x <= halfWidth; x++) {
        for (let y = -MAP_RADIUS; y <= MAP_RADIUS; y++) {
            if (!isOnIsland(x, y)) continue;
            if (Math.sqrt(x * x + y * y) <= 3) continue; // центр свободен под спавн/терминал
            cells.push({ x, y });
        }
    }

    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = cells[i]; cells[i] = cells[j]; cells[j] = t;
    }

    const result: ResourceNode[] = [];
    let idx = 0;
    let id = 0;
    const types = Object.keys(RESOURCE_COUNTS) as ResourceType[];
    for (const type of types) {
        for (let n = 0; n < RESOURCE_COUNTS[type]; n++) {
            if (idx >= cells.length) break;
            const c = cells[idx];
            idx++;
            result.push({ id: 'res' + id, type, x: c.x, y: c.y, amount: RESOURCES[type].amount });
            id++;
        }
    }
    return result;
}