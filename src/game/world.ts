import type { Belt, Building, Coord, Drop, ResourceNode, ResourceType, Splitter } from './types';
import { MAP_RADIUS, RESOURCES, RESOURCE_TYPES, TERMINAL_CELL, DROP_TTL, NODE_TARGET } from './config';
import { isOnIsland, key } from './grid';
import { footprint } from './buildings';

let seq = 0;
function uid(prefix: string): string {
    seq++;
    return prefix + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

export function occupied(nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>): Set<string> {
    const set = new Set<string>();
    set.add(key(TERMINAL_CELL));
    for (const d of [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 }]) {
        set.add(key({ x: TERMINAL_CELL.x + d.x, y: TERMINAL_CELL.y + d.y }));
    }
    for (const b of buildings) for (const c of footprint(b.type, b.x, b.y)) set.add(key(c));
    for (const n of nodes) set.add(key(n));
    for (const k of Object.keys(belts)) set.add(k);
    for (const k of Object.keys(splitters)) set.add(k);
    return set;
}

export function freeCells(nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>, player: Coord): Coord[] {
    const taken = occupied(nodes, buildings, belts, splitters);
    taken.add(key(player));
    const out: Coord[] = [];
    const halfWidth = Math.ceil(MAP_RADIUS * Math.sqrt(3) / 2);
    for (let x = -halfWidth; x <= halfWidth; x++) {
        for (let y = -MAP_RADIUS; y <= MAP_RADIUS; y++) {
            if (!isOnIsland(x, y)) continue;
            if (Math.sqrt(x * x + y * y) <= 2) continue;
            if (taken.has(key({ x, y }))) continue;
            out.push({ x, y });
        }
    }
    return out;
}

function pickType(): ResourceType {
    let total = 0;
    for (const t of RESOURCE_TYPES) total += RESOURCES[t].weight;
    let r = Math.random() * total;
    for (const t of RESOURCE_TYPES) { r -= RESOURCES[t].weight; if (r <= 0) return t; }
    return 'wood';
}

export function spawnNode(nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>, player: Coord): ResourceNode | null {
    if (nodes.length >= NODE_TARGET) return null;
    const cells = freeCells(nodes, buildings, belts, splitters, player);
    if (cells.length === 0) return null;
    const c = cells[Math.floor(Math.random() * cells.length)];
    const type = pickType();
    return { id: uid('n'), type, x: c.x, y: c.y, hp: RESOURCES[type].hp, maxHp: RESOURCES[type].hp };
}

export function initialNodes(buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>, player: Coord): ResourceNode[] {
    const list: ResourceNode[] = [];
    for (let i = 0; i < NODE_TARGET; i++) {
        const n = spawnNode(list, buildings, belts, splitters, player);
        if (!n) break;
        list.push(n);
    }
    return list;
}

export function makeDrops(node: ResourceNode, now: number): Drop[] {
    const count = RESOURCES[node.type].drops;
    const out: Drop[] = [];
    for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.8;
        const r = 5 + Math.random() * 7;
        out.push({ id: uid('d'), type: node.type, x: node.x, y: node.y, ox: Math.cos(a) * r, oy: Math.sin(a) * r, expiresAt: now + DROP_TTL });
    }
    return out;
}