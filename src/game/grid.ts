import type { Coord, Dir, Turn } from './types';
import { TILE_SIZE } from './config';

export function isOnIsland(x: number, y: number, radius: number): boolean {
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const halfWidth = radius * Math.sqrt(3) / 2;
    if (ay <= radius / 2) return ax <= halfWidth;
    return ax <= (radius - ay) * Math.sqrt(3);
}

export function islandHalfWidth(radius: number): number {
    return Math.ceil(radius * Math.sqrt(3) / 2);
}

export function key(c: Coord): string { return c.x + ',' + c.y; }
export function unkey(k: string): Coord {
    const p = k.split(',');
    return { x: Number(p[0]), y: Number(p[1]) };
}

export function toPixel(c: Coord): Coord { return { x: c.x * TILE_SIZE, y: c.y * TILE_SIZE }; }
export function fromPixel(x: number, y: number): Coord {
    return { x: Math.round(x / TILE_SIZE), y: Math.round(y / TILE_SIZE) };
}

export const DIR_VEC: Record<Dir, Coord> = {
    N: { x: 0, y: -1 }, E: { x: 1, y: 0 }, S: { x: 0, y: 1 }, W: { x: -1, y: 0 },
};
export const DIR_ORDER: Dir[] = ['N', 'E', 'S', 'W'];
export const DIR_ARROW: Record<Dir, string> = { N: '↑', E: '→', S: '↓', W: '←' };
export const DIR_NAME: Record<Dir, string> = { N: 'Север', E: 'Восток', S: 'Юг', W: 'Запад' };

export function rotateDir(d: Dir): Dir { return DIR_ORDER[(DIR_ORDER.indexOf(d) + 1) % 4]; }
export function oppositeDir(d: Dir): Dir { return rotateDir(rotateDir(d)); }

export function turnDir(d: Dir, t: Turn): Dir {
    const i = DIR_ORDER.indexOf(d);
    if (t === 'straight') return d;
    if (t === 'left') return DIR_ORDER[(i + 3) % 4];
    return DIR_ORDER[(i + 1) % 4];
}

export function dirBetween(from: Coord, to: Coord): Dir | null {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (dx === 1 && dy === 0) return 'E';
    if (dx === -1 && dy === 0) return 'W';
    if (dx === 0 && dy === 1) return 'S';
    if (dx === 0 && dy === -1) return 'N';
    return null;
}