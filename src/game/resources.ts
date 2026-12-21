import type { Coord, ResourceNode, ResourceType } from './types';
import { RESOURCES, RESOURCE_COUNTS, MAP_RADIUS, WORLD_SEED, RESOURCE_TYPES } from './config';
import { isOnIsland } from './grid';

// Детерминированный RNG: остров одинаков при каждой загрузке, прогресс добычи хранится в сторе
function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function generateResources(): ResourceNode[] {
    const rnd = mulberry32(WORLD_SEED);
    const cells: Coord[] = [];
    const halfWidth = Math.ceil(MAP_RADIUS * Math.sqrt(3) / 2);
    for (let x = -halfWidth; x <= halfWidth; x++) {
        for (let y = -MAP_RADIUS; y <= MAP_RADIUS; y++) {
            if (!isOnIsland(x, y)) continue;
            if (Math.sqrt(x * x + y * y) <= 3) continue;
            cells.push({ x, y });
        }
    }
    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        const t = cells[i]; cells[i] = cells[j]; cells[j] = t;
    }
    const result: ResourceNode[] = [];
    let idx = 0;
    let id = 0;
    for (const type of RESOURCE_TYPES as ResourceType[]) {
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