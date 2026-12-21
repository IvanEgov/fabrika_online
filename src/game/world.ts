import type { Belt, Building, Coord, Drop, ResourceNode, ResourceType, Splitter } from './types';
import { RESOURCES, RESOURCE_TYPES, TERMINAL_CELL, DROP_TTL, nodeTargetFor } from './config';
import { isOnIsland, islandHalfWidth, key } from './grid';
import { footprint } from './buildings';

let seq = 0;
function uid(prefix: string): string {
    seq++;
    return prefix + Date.now().toString(36) + seq.toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

const AROUND: Coord[] = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

function taken(nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>): Set<string> {
    const set = new Set<string>();
    for (const b of buildings) for (const c of footprint(b.type, b.x, b.y)) set.add(key(c));
    for (const n of nodes) set.add(key(n));
    for (const k of Object.keys(belts)) set.add(k);
    for (const k of Object.keys(splitters)) set.add(k);
    return set;
}

export function occupied(nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>): Set<string> {
    const set = taken(nodes, buildings, belts, splitters);
    set.add(key(TERMINAL_CELL));
    for (const d of AROUND) set.add(key({ x: TERMINAL_CELL.x + d.x, y: TERMINAL_CELL.y + d.y }));
    return set;
}

export function buildBlocked(nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>): Set<string> {
    const set = taken(nodes, buildings, belts, splitters);
    set.add(key(TERMINAL_CELL));
    return set;
}

export function freeCells(
    nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>,
    splitters: Record<string, Splitter>, player: Coord, radius: number,
): Coord[] {
    const busy = occupied(nodes, buildings, belts, splitters);
    busy.add(key(player));
    const out: Coord[] = [];
    const halfWidth = islandHalfWidth(radius);
    for (let x = -halfWidth; x <= halfWidth; x++) {
        for (let y = -radius; y <= radius; y++) {
            if (!isOnIsland(x, y, radius)) continue;
            if (Math.sqrt(x * x + y * y) <= 2) continue;
            if (busy.has(key({ x, y }))) continue;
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

export function spawnNode(
    nodes: ResourceNode[], buildings: Building[], belts: Record<string, Belt>,
    splitters: Record<string, Splitter>, player: Coord, radius: number, hpDelta = 0,
): ResourceNode | null {
    if (nodes.length >= nodeTargetFor(radius)) return null;
    const cells = freeCells(nodes, buildings, belts, splitters, player, radius);
    if (cells.length === 0) return null;
    const c = cells[Math.floor(Math.random() * cells.length)];
    const type = pickType();
    const hp = Math.max(1, RESOURCES[type].hp + hpDelta);
    return { id: uid('n'), type, x: c.x, y: c.y, hp, maxHp: hp };
}

export function initialNodes(
    buildings: Building[], belts: Record<string, Belt>, splitters: Record<string, Splitter>,
    player: Coord, radius: number,
): ResourceNode[] {
    const list: ResourceNode[] = [];
    const target = nodeTargetFor(radius);
    for (let i = 0; i < target; i++) {
        const n = spawnNode(list, buildings, belts, splitters, player, radius);
        if (!n) break;
        list.push(n);
    }
    return list;
}

export function makeDrops(node: ResourceNode, now: number, bonus = 0): Drop[] {
    const count = RESOURCES[node.type].drops + bonus;
    const out: Drop[] = [];
    for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.8;
        const r = 5 + Math.random() * 7;
        out.push({ id: uid('d'), type: node.type, x: node.x, y: node.y, ox: Math.cos(a) * r, oy: Math.sin(a) * r, expiresAt: now + DROP_TTL });
    }
    return out;
}