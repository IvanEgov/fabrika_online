import type { Belt, Building, Coord, Dir, ItemType, Splitter, Turn } from './types';
import { TERMINAL_CELL, RECIPES, BUFFER_CAP } from './config';
import { DIR_VEC, key, unkey, turnDir, oppositeDir } from './grid';
import { footprint } from './buildings';
import { isStorage, slotsOf, storeAccepts, storeAdd, storeTake } from './storage';

export interface FlowWork {
    buildings: Building[];
    belts: Record<string, Belt>;
    splitters: Record<string, Splitter>;
    inventory: Record<ItemType, number>;
}

export interface FlowEvent { exported: number; exportItem: ItemType; stored: number; }

export function splitterOuts(dir: Dir): { turn: Turn; dir: Dir }[] {
    return [
        { turn: 'straight', dir: turnDir(dir, 'straight') },
        { turn: 'left', dir: turnDir(dir, 'left') },
        { turn: 'right', dir: turnDir(dir, 'right') },
    ];
}

function buildingAt(buildings: Building[], c: Coord): Building | null {
    for (const b of buildings) {
        if (c.x < b.x || c.y < b.y) continue;
        if (footprint(b.type, b.x, b.y).some((f) => f.x === c.x && f.y === c.y)) return b;
    }
    return null;
}

function machineAccepts(b: Building, item: ItemType): boolean {
    if (isStorage(b.type)) return storeAccepts(slotsOf(b), item);
    const r = RECIPES[b.type];
    if (!r || (r.in[item] ?? 0) <= 0) return false;
    return (b.input[item] ?? 0) < BUFFER_CAP;
}

function cellAccepts(work: FlowWork, c: Coord, item: ItemType, now: number, claimed: Set<string>): boolean {
    const k = key(c);
    const b = work.belts[k];
    if (b) return b.item === null && !claimed.has(k) && (b.filter === null || b.filter === item);
    const sp = work.splitters[k];
    if (sp) return sp.item === null && !claimed.has(k) && (sp.filter === null || sp.filter === item);
    if (c.x === TERMINAL_CELL.x && c.y === TERMINAL_CELL.y) return true;
    const bld = buildingAt(work.buildings, c);
    if (bld && now >= bld.startedAt + bld.buildMs) return machineAccepts(bld, item);
    return false;
}

function resolveSplitter(work: FlowWork, k: string, sp: Splitter, now: number, claimed: Set<string>): { to: Coord; turn: Turn } | null {
    if (!sp.item) return null;
    const c = unkey(k);
    for (const turn of sp.priority) {
        const outDir = turnDir(sp.dir, turn);
        const filter = sp.outFilters[turn];
        if (filter !== null && filter !== sp.item) continue;
        const v = DIR_VEC[outDir];
        const to: Coord = { x: c.x + v.x, y: c.y + v.y };
        if (cellAccepts(work, to, sp.item, now, claimed)) return { to, turn };
    }
    return null;
}

export function flowTarget(work: FlowWork, k: string, now: number): Coord | null {
    const belt = work.belts[k];
    if (belt) {
        if (!belt.item) return null;
        const c = unkey(k);
        const v = DIR_VEC[belt.dir];
        const to: Coord = { x: c.x + v.x, y: c.y + v.y };
        return cellAccepts(work, to, belt.item, now, new Set()) ? to : null;
    }
    const sp = work.splitters[k];
    if (sp) {
        const r = resolveSplitter(work, k, sp, now, new Set());
        return r ? r.to : null;
    }
    return null;
}

export function networkStep(work: FlowWork, now: number): FlowEvent {
    const srcBelts = work.belts;
    const srcSplitters = work.splitters;
    const nextBelts: Record<string, Belt> = {};
    const nextSplitters: Record<string, Splitter> = {};
    for (const k of Object.keys(srcBelts)) nextBelts[k] = { ...srcBelts[k] };
    for (const k of Object.keys(srcSplitters)) {
        nextSplitters[k] = { ...srcSplitters[k], outFilters: { ...srcSplitters[k].outFilters }, priority: [...srcSplitters[k].priority] };
    }

    const claimed = new Set<string>();
    const moves: { from: string; fromKind: 'belt' | 'splitter'; to: string | null; item: ItemType }[] = [];
    let exported = 0;
    let exportItem: ItemType = 'brick';
    let stored = 0;

    const deposit = (to: Coord, item: ItemType): boolean => {
        if (to.x === TERMINAL_CELL.x && to.y === TERMINAL_CELL.y) {
            work.inventory[item] += 1; exported++; exportItem = item; return true;
        }
        const bld = buildingAt(work.buildings, to);
        if (!bld) return false;
        if (isStorage(bld.type)) {
            const res = storeAdd(slotsOf(bld), item, 1);
            if (res.accepted > 0) { bld.slots = res.slots; stored += res.accepted; return true; }
            return false;
        }
        if (machineAccepts(bld, item)) {
            bld.input = { ...bld.input, [item]: (bld.input[item] ?? 0) + 1 };
            return true;
        }
        return false;
    };

    for (const k of Object.keys(srcBelts)) {
        const b = srcBelts[k];
        if (!b.item) continue;
        const c = unkey(k);
        const v = DIR_VEC[b.dir];
        const to: Coord = { x: c.x + v.x, y: c.y + v.y };
        if (!cellAccepts(work, to, b.item, now, claimed)) { nextBelts[k].stuck = b.stuck + 1; continue; }
        const tk = key(to);
        if (srcBelts[tk] || srcSplitters[tk]) { claimed.add(tk); moves.push({ from: k, fromKind: 'belt', to: tk, item: b.item }); }
        else if (deposit(to, b.item)) moves.push({ from: k, fromKind: 'belt', to: null, item: b.item });
        else nextBelts[k].stuck = b.stuck + 1;
    }

    for (const k of Object.keys(srcSplitters)) {
        const sp = srcSplitters[k];
        if (!sp.item) continue;
        const r = resolveSplitter(work, k, sp, now, claimed);
        if (!r) { nextSplitters[k].stuck = sp.stuck + 1; continue; }
        const tk = key(r.to);
        if (srcBelts[tk] || srcSplitters[tk]) { claimed.add(tk); moves.push({ from: k, fromKind: 'splitter', to: tk, item: sp.item }); }
        else if (deposit(r.to, sp.item)) moves.push({ from: k, fromKind: 'splitter', to: null, item: sp.item });
        else nextSplitters[k].stuck = sp.stuck + 1;
    }

    for (const m of moves) {
        if (m.fromKind === 'belt') nextBelts[m.from].item = null;
        else nextSplitters[m.from].item = null;
    }
    for (const m of moves) {
        if (m.fromKind === 'belt') nextBelts[m.from].stuck = 0; else nextSplitters[m.from].stuck = 0;
        if (!m.to) continue;
        if (nextBelts[m.to]) { nextBelts[m.to].item = m.item; nextBelts[m.to].stuck = 0; }
        else if (nextSplitters[m.to]) { nextSplitters[m.to].item = m.item; nextSplitters[m.to].stuck = 0; }
    }

    for (const k of Object.keys(nextBelts)) {
        const b = nextBelts[k];
        if (b.item) continue;
        const c = unkey(k);
        const v = DIR_VEC[oppositeDir(b.dir)];
        const behind: Coord = { x: c.x + v.x, y: c.y + v.y };
        const bld = buildingAt(work.buildings, behind);
        if (!bld || now < bld.startedAt + bld.buildMs) continue;
        if (isStorage(bld.type)) {
            const took = storeTake(slotsOf(bld), 1, b.filter);
            if (took) { bld.slots = took.slots; b.item = took.item; b.stuck = 0; }
        } else {
            const item = (Object.keys(bld.output) as ItemType[]).find((it) => (bld.output[it] ?? 0) > 0 && (b.filter === null || b.filter === it));
            if (item) { bld.output = { ...bld.output, [item]: (bld.output[item] ?? 0) - 1 }; b.item = item; b.stuck = 0; }
        }
    }

    for (const k of Object.keys(nextSplitters)) {
        const sp = nextSplitters[k];
        if (sp.item) continue;
        const c = unkey(k);
        const v = DIR_VEC[oppositeDir(sp.dir)];
        const behind: Coord = { x: c.x + v.x, y: c.y + v.y };
        const bld = buildingAt(work.buildings, behind);
        if (!bld || now < bld.startedAt + bld.buildMs) continue;
        if (isStorage(bld.type)) {
            const took = storeTake(slotsOf(bld), 1, sp.filter);
            if (took) { bld.slots = took.slots; sp.item = took.item; sp.stuck = 0; }
        } else {
            const item = (Object.keys(bld.output) as ItemType[]).find((it) => (bld.output[it] ?? 0) > 0 && (sp.filter === null || sp.filter === it));
            if (item) { bld.output = { ...bld.output, [item]: (bld.output[item] ?? 0) - 1 }; sp.item = item; sp.stuck = 0; }
        }
    }

    work.belts = nextBelts;
    work.splitters = nextSplitters;
    return { exported, exportItem, stored };
}