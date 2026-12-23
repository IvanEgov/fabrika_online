import type { Belt, Building, Coord, Dir, ItemType, Splitter, Tunnel, Turn } from './types';
import { TERMINAL_CELL, RECIPES, BUFFER_CAP, SLOT_CAP } from './config';
import { DIR_VEC, key, unkey, turnDir } from './grid';
import { footprint } from './buildings';
import { isStorage, slotsOf, storeAccepts, storeAdd, storeTake } from './storage';

export interface FlowWork {
    buildings: Building[];
    belts: Record<string, Belt>;
    splitters: Record<string, Splitter>;
    tunnels: Record<string, Tunnel>;
    inventory: Record<ItemType, number>;
}

export interface FlowEvent { exported: number; exportItem: ItemType; stored: number; }

function aheadOf(c: Coord, dir: Dir): Coord {
    const v = DIR_VEC[dir];
    return { x: c.x + v.x, y: c.y + v.y };
}
function behindOf(c: Coord, dir: Dir): Coord {
    const v = DIR_VEC[dir];
    return { x: c.x - v.x, y: c.y - v.y };
}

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

function machineAccepts(b: Building, item: ItemType, cap: number): boolean {
    if (isStorage(b.type)) return storeAccepts(slotsOf(b), item, cap);
    const r = RECIPES[b.type];
    if (!r || (r.in[item] ?? 0) <= 0) return false;
    return (b.input[item] ?? 0) < BUFFER_CAP;
}

function pullableFrom(b: Building, filter: ItemType | null): ItemType | null {
    if (isStorage(b.type)) {
        const pool = slotsOf(b);
        const slot = filter
            ? pool.find((s) => s.n > 0 && s.item === filter)
            : pool.filter((s) => s.n > 0).sort((x, y) => y.n - x.n)[0];
        return slot?.item ?? null;
    }
    const keys = Object.keys(b.output) as ItemType[];
    return keys.find((it) => (b.output[it] ?? 0) > 0 && (filter === null || filter === it)) ?? null;
}

function cellAccepts(work: FlowWork, c: Coord, item: ItemType, now: number, claimed: Set<string>, cap: number): boolean {
    const k = key(c);
    const b = work.belts[k];
    if (b) return b.item === null && !claimed.has(k) && (b.filter === null || b.filter === item);
    const sp = work.splitters[k];
    if (sp) return sp.item === null && !claimed.has(k) && (sp.filter === null || sp.filter === item);
    const tn = work.tunnels[k];
    if (tn) return tn.item === null && !claimed.has(k) && (tn.filter === null || tn.filter === item);
    if (c.x === TERMINAL_CELL.x && c.y === TERMINAL_CELL.y) return true;
    const bld = buildingAt(work.buildings, c);
    if (bld && now >= bld.startedAt + bld.buildMs) return machineAccepts(bld, item, cap);
    return false;
}

function resolveSplitter(work: FlowWork, k: string, sp: Splitter, now: number, claimed: Set<string>, cap: number): { to: Coord; turn: Turn } | null {
    if (!sp.item) return null;
    const c = unkey(k);
    for (const turn of sp.priority) {
        const filter = sp.outFilters[turn];
        if (filter !== null && filter !== sp.item) continue;
        const to = aheadOf(c, turnDir(sp.dir, turn));
        if (cellAccepts(work, to, sp.item, now, claimed, cap)) return { to, turn };
    }
    return null;
}

/** Куда поедет груз с этой клетки — для отрисовки. Тоннель отдаёт на выход. */
export function flowTarget(work: FlowWork, k: string, now: number, cap: number = SLOT_CAP): Coord | null {
    const belt = work.belts[k];
    if (belt) {
        if (!belt.item) return null;
        const to = aheadOf(unkey(k), belt.dir);
        return cellAccepts(work, to, belt.item, now, new Set<string>(), cap) ? to : null;
    }
    const sp = work.splitters[k];
    if (sp) {
        const r = resolveSplitter(work, k, sp, now, new Set<string>(), cap);
        return r ? r.to : null;
    }
    const tn = work.tunnels[k];
    if (tn) {
        if (!tn.item) return null;
        const to = aheadOf(tn.exit, tn.dir);
        return cellAccepts(work, to, tn.item, now, new Set<string>(), cap) ? to : null;
    }
    return null;
}

export function intakeSource(work: FlowWork, k: string, now: number): { cell: Coord; building: Building; goods: ItemType | null } | null {
    const node = work.belts[k] ?? work.splitters[k] ?? work.tunnels[k];
    if (!node) return null;
    const cell = behindOf(unkey(k), node.dir);
    const b = buildingAt(work.buildings, cell);
    if (!b || now < b.startedAt + b.buildMs) return null;
    return { cell, building: b, goods: pullableFrom(b, node.filter) };
}

export function networkStep(work: FlowWork, now: number, cap: number = SLOT_CAP): FlowEvent {
    const srcBelts = work.belts;
    const srcSplitters = work.splitters;
    const srcTunnels = work.tunnels;
    const nextBelts: Record<string, Belt> = {};
    const nextSplitters: Record<string, Splitter> = {};
    const nextTunnels: Record<string, Tunnel> = {};
    for (const k of Object.keys(srcBelts)) nextBelts[k] = { ...srcBelts[k] };
    for (const k of Object.keys(srcSplitters)) {
        nextSplitters[k] = { ...srcSplitters[k], outFilters: { ...srcSplitters[k].outFilters }, priority: [...srcSplitters[k].priority] };
    }
    for (const k of Object.keys(srcTunnels)) nextTunnels[k] = { ...srcTunnels[k], exit: { ...srcTunnels[k].exit } };

    const claimed = new Set<string>();
    type Kind = 'belt' | 'splitter' | 'tunnel';
    const moves: { from: string; fromKind: Kind; to: string | null; item: ItemType }[] = [];
    let exported = 0;
    let exportItem: ItemType = 'brick';
    let stored = 0;

    const deposit = (to: Coord, item: ItemType): boolean => {
        if (to.x === TERMINAL_CELL.x && to.y === TERMINAL_CELL.y) {
            work.inventory[item] = (work.inventory[item] ?? 0) + 1;
            exported++;
            exportItem = item;
            return true;
        }
        const bld = buildingAt(work.buildings, to);
        if (!bld) return false;
        if (isStorage(bld.type)) {
            const res = storeAdd(slotsOf(bld), item, 1, cap);
            if (res.accepted > 0) { bld.slots = res.slots; stored += res.accepted; return true; }
            return false;
        }
        if (machineAccepts(bld, item, cap)) {
            bld.input = { ...bld.input, [item]: (bld.input[item] ?? 0) + 1 };
            return true;
        }
        return false;
    };

    const push = (from: string, fromKind: Kind, to: Coord, item: ItemType, stuckRef: { stuck: number }) => {
        if (!cellAccepts(work, to, item, now, claimed, cap)) { stuckRef.stuck++; return; }
        const tk = key(to);
        if (srcBelts[tk] || srcSplitters[tk] || srcTunnels[tk]) {
            claimed.add(tk);
            moves.push({ from, fromKind, to: tk, item });
        } else if (deposit(to, item)) {
            moves.push({ from, fromKind, to: null, item });
        } else stuckRef.stuck++;
    };

    for (const k of Object.keys(srcBelts)) {
        const b = srcBelts[k];
        if (!b.item) continue;
        push(k, 'belt', aheadOf(unkey(k), b.dir), b.item, nextBelts[k]);
    }
    for (const k of Object.keys(srcSplitters)) {
        const sp = srcSplitters[k];
        if (!sp.item) continue;
        const r = resolveSplitter(work, k, sp, now, claimed, cap);
        if (!r) { nextSplitters[k].stuck = sp.stuck + 1; continue; }
        const tk = key(r.to);
        if (srcBelts[tk] || srcSplitters[tk] || srcTunnels[tk]) {
            claimed.add(tk);
            moves.push({ from: k, fromKind: 'splitter', to: tk, item: sp.item });
        } else if (deposit(r.to, sp.item)) {
            moves.push({ from: k, fromKind: 'splitter', to: null, item: sp.item });
        } else nextSplitters[k].stuck = sp.stuck + 1;
    }
    for (const k of Object.keys(srcTunnels)) {
        const tn = srcTunnels[k];
        if (!tn.item) continue;
        push(k, 'tunnel', aheadOf(tn.exit, tn.dir), tn.item, nextTunnels[k]);
    }

    const clear = (k: string, kind: Kind) => {
        if (kind === 'belt') nextBelts[k].item = null;
        else if (kind === 'splitter') nextSplitters[k].item = null;
        else nextTunnels[k].item = null;
    };
    const fill = (k: string, item: ItemType) => {
        if (nextBelts[k]) { nextBelts[k].item = item; nextBelts[k].stuck = 0; }
        else if (nextSplitters[k]) { nextSplitters[k].item = item; nextSplitters[k].stuck = 0; }
        else if (nextTunnels[k]) { nextTunnels[k].item = item; nextTunnels[k].stuck = 0; }
    };

    for (const m of moves) clear(m.from, m.fromKind);
    for (const m of moves) {
        if (m.fromKind === 'belt') nextBelts[m.from].stuck = 0;
        else if (m.fromKind === 'splitter') nextSplitters[m.from].stuck = 0;
        else nextTunnels[m.from].stuck = 0;
        if (m.to) fill(m.to, m.item);
    }

    const pullInto = (k: string, dir: Dir, filter: ItemType | null, set: (it: ItemType) => void) => {
        const behind = behindOf(unkey(k), dir);
        const bld = buildingAt(work.buildings, behind);
        if (!bld || now < bld.startedAt + bld.buildMs) return;
        if (isStorage(bld.type)) {
            const took = storeTake(slotsOf(bld), 1, filter);
            if (took) { bld.slots = took.slots; set(took.item); }
            return;
        }
        const item = pullableFrom(bld, filter);
        if (!item) return;
        bld.output = { ...bld.output, [item]: (bld.output[item] ?? 0) - 1 };
        set(item);
    };

    for (const k of Object.keys(nextBelts)) {
        const b = nextBelts[k];
        if (b.item) continue;
        pullInto(k, b.dir, b.filter, (it) => { b.item = it; b.stuck = 0; });
    }
    for (const k of Object.keys(nextSplitters)) {
        const sp = nextSplitters[k];
        if (sp.item) continue;
        pullInto(k, sp.dir, sp.filter, (it) => { sp.item = it; sp.stuck = 0; });
    }
    for (const k of Object.keys(nextTunnels)) {
        const tn = nextTunnels[k];
        if (tn.item) continue;
        pullInto(k, tn.dir, tn.filter, (it) => { tn.item = it; tn.stuck = 0; });
    }

    work.belts = nextBelts;
    work.splitters = nextSplitters;
    work.tunnels = nextTunnels;
    return { exported, exportItem, stored };
}