import type { Coord } from './types';
import { TILE_SIZE, MAP_RADIUS } from './config';

// ќстров-шестиугольник (вершины сверху/снизу), клетки квадратные.
// Ёта формула уже подтверждена тобой визуально Ч не мен€ем.
export function isOnIsland(x: number, y: number): boolean {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const halfWidth = MAP_RADIUS * Math.sqrt(3) / 2;
    if (ay <= MAP_RADIUS / 2) return ax <= halfWidth;
    return ax <= (MAP_RADIUS - ay) * Math.sqrt(3);
}

export function key(c: Coord): string {
    return c.x + ',' + c.y;
}

export function toPixel(c: Coord): Coord {
    return { x: c.x * TILE_SIZE, y: c.y * TILE_SIZE };
}

export function fromPixel(x: number, y: number): Coord {
    return { x: Math.round(x / TILE_SIZE), y: Math.round(y / TILE_SIZE) };
}