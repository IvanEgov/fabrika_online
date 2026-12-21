import type { Coord } from './types';
import { key, isOnIsland } from './grid';

const DIRS: Coord[] = [
    { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

function dist(a: Coord, b: Coord): number {
    return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function findPath(start: Coord, goal: Coord, blocked: Set<string>, radius: number): Coord[] {
    if (blocked.has(key(goal)) || !isOnIsland(goal.x, goal.y, radius)) return [];
    if (start.x === goal.x && start.y === goal.y) return [start];

    const open = new Set<string>([key(start)]);
    const from = new Map<string, Coord>();
    const g = new Map<string, number>([[key(start), 0]]);
    const f = new Map<string, number>([[key(start), dist(start, goal)]]);

    while (open.size > 0) {
        let curKey = '';
        let best = Infinity;
        for (const k of open) {
            const v = f.get(k) ?? Infinity;
            if (v < best) { best = v; curKey = k; }
        }
        const parts = curKey.split(',');
        const cur: Coord = { x: Number(parts[0]), y: Number(parts[1]) };

        if (cur.x === goal.x && cur.y === goal.y) {
            const path: Coord[] = [cur];
            let k = curKey;
            while (from.has(k)) {
                const prev = from.get(k);
                if (!prev) break;
                path.unshift(prev);
                k = key(prev);
            }
            return path;
        }

        open.delete(curKey);
        for (const d of DIRS) {
            const n: Coord = { x: cur.x + d.x, y: cur.y + d.y };
            const nk = key(n);
            if (blocked.has(nk) || !isOnIsland(n.x, n.y, radius)) continue;
            const ng = (g.get(curKey) ?? Infinity) + 1;
            if (ng < (g.get(nk) ?? Infinity)) {
                from.set(nk, cur);
                g.set(nk, ng);
                f.set(nk, ng + dist(n, goal));
                open.add(nk);
            }
        }
    }
    return [];
}