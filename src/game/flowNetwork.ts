import type { Belt, Building, Coord, Dir, ItemType, Splitter, Turn } from './types';
import { TERMINAL_CELL, RECIPES, BUFFER_CAP, SLOT_CAP } from './config';
import { DIR_VEC, key, unkey, turnDir } from './grid';
import { footprint } from './buildings';
import { isStorage, slotsOf, storeAccepts, storeAdd, storeTake } from './storage';

export interface FlowWork {
    buildings: Building[];
    belts: Record<string, Belt>;
    splitters: Record<string, Splitter>;
    inventory: Record<ItemType, number>;
}

export interface FlowEvent { exported: number; exportItem: ItemType; stored: number; }

/** Клетка, КУДА лента отдаёт груз. */
function aheadOf(c: Coord, dir: Dir): Coord {
    const v = DIR_VEC[dir];
    return { x: c.x + v.x, y: c.y + v.y };
}

/** Клетка, ОТКУДА лента забирает груз (за её спиной). */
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
    const pool = isStorage(b.type) ? slotsOf(b) : null;
    if (pool) {
        const slot = filter
            ? pool.find((s) => s.n > 0 && s.item === filter)
            : pool.filter((s) => s.n > 0).sort((x, y) => y.n - x.n)[0];
        return slot?.item ?? null;
    }
    const keys = Object.keys(b.output) as ItemType[];
    return keys.find((it) => (b.output[it] ?? 0) > 0 && (filter === null || filter === it)) ?? null;
}

function cellAccepts(
    work: FlowWork, c: Coord, item: ItemType, now: number, claimed: Set<string>, cap: number,
): boolean {
    const k = key(c);
    const b = work.belts[k];
    if (b) return b.item === null && !claimed.has(k) && (b.filter === null || b.filter === item);
    const sp = work.splitters[k];
    if (sp) return sp.item === null && !claimed.has(k) && (sp.filter === null || sp.filter === item);
    if (c.x === TERMINAL_CELL.x && c.y === TERMINAL_CELL.y) return true;
    const bld = buildingAt(work.buildings, c);
    if (bld && now >= bld.startedAt + bld.buildMs) return machineAccepts(bld, item, cap);
    return false;
}

function resolveSplitter(
    work: FlowWork, k: string, sp: Splitter, now: number, claimed: Set<string>, cap: number,
): { to: Coord; turn: Turn } | null {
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

/** Куда поедет груз с этой клетки на следующем шаге — для отрисовки. */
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
    return null;
}

/** Что стоит за спиной ленты/тройника: здание-источник и есть ли в нём подходящий груз. */
export function intakeSource(
    work: FlowWork, k: string, now: number,
): { cell: Coord; building: Building; goods: ItemType | null } | null {
    const node = work.belts[k] ?? work.splitters[k];
    if (!node) return null;
    const cell = behindOf(unkey(k), node.dir);
    const b = buildingAt(work.buildings, cell);
    if (!b || now < b.startedAt + b.buildMs) return null;
    return { cell, building: b, goods: pullableFrom(b, node.filter) };
}

export function networkStep(work: FlowWork, now: number, cap: number = SLOT_CAP): FlowEvent {
    const srcBelts = work.belts;
    const srcSplitters = work.splitters;
    const nextBelts: Record<string, Belt> = {};
    const nextSplitters: Record<string, Splitter> = {};
    for (const k of Object.keys(srcBelts)) nextBelts[k] = { ...srcBelts[k] };
    for (const k of Object.keys(srcSplitters)) {
        nextSplitters[k] = {
            ...srcSplitters[k],
            outFilters: { ...srcSplitters[k].outFilters },
            priority: [...srcSplitters[k].priority],
        };
    }

    const claimed = new Set<string>();
    const moves: { from: string; fromKind: 'belt' | 'splitter'; to: string | null; item: ItemType }[] = [];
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
            if (res.accepted > 0) {
                bld.slots = res.slots;
                stored += res.accepted;
                return true;
            }
            return false;
        }
        if (machineAccepts(bld, item, cap)) {
            bld.input = { ...bld.input, [item]: (bld.input[item] ?? 0) + 1 };
            return true;
        }
        return false;
    };

    // 1. Отдача груза вперёд
    for (const k of Object.keys(srcBelts)) {
        const b = srcBelts[k];
        if (!b.item) continue;
        const to = aheadOf(unkey(k), b.dir);
        if (!cellAccepts(work, to, b.item, now, claimed, cap)) {
            nextBelts[k].stuck = b.stuck + 1;
            continue;
        }
        const tk = key(to);
        if (srcBelts[tk] || srcSplitters[tk]) {
            claimed.add(tk);
            moves.push({ from: k, fromKind: 'belt', to: tk, item: b.item });
        } else if (deposit(to, b.item)) {
            moves.push({ from: k, fromKind: 'belt', to: null, item: b.item });
        } else {
            nextBelts[k].stuck = b.stuck + 1;
        }
    }

    for (const k of Object.keys(srcSplitters)) {
        const sp = srcSplitters[k];
        if (!sp.item) continue;
        const r = resolveSplitter(work, k, sp, now, claimed, cap);
        if (!r) {
            nextSplitters[k].stuck = sp.stuck + 1;
            continue;
        }
        const tk = key(r.to);
        if (srcBelts[tk] || srcSplitters[tk]) {
            claimed.add(tk);
            moves.push({ from: k, fromKind: 'splitter', to: tk, item: sp.item });
        } else if (deposit(r.to, sp.item)) {
            moves.push({ from: k, fromKind: 'splitter', to: null, item: sp.item });
        } else {
            nextSplitters[k].stuck = sp.stuck + 1;
        }
    }

    // сначала снимаем, потом кладём — грузы не теряются
    for (const m of moves) {
        if (m.fromKind === 'belt') nextBelts[m.from].item = null;
        else nextSplitters[m.from].item = null;
    }
    for (const m of moves) {
        if (m.fromKind === 'belt') nextBelts[m.from].stuck = 0;
        else nextSplitters[m.from].stuck = 0;
        if (!m.to) continue;
        if (nextBelts[m.to]) {
            nextBelts[m.to].item = m.item;
            nextBelts[m.to].stuck = 0;
        } else if (nextSplitters[m.to]) {
            nextSplitters[m.to].item = m.item;
            nextSplitters[m.to].stuck = 0;
        }
    }

    // 2. Забор груза из здания ЗА СПИНОЙ ленты
    for (const k of Object.keys(nextBelts)) {
        const b = nextBelts[k];
        if (b.item) continue;
        const behind = behindOf(unkey(k), b.dir);
        const bld = buildingAt(work.buildings, behind);
        if (!bld || now < bld.startedAt + bld.buildMs) continue;
        if (isStorage(bld.type)) {
            const took = storeTake(slotsOf(bld), 1, b.filter);
            if (took) {
                bld.slots = took.slots;
                b.item = took.item;
                b.stuck = 0;
            }
            continue;
        }
        const item = pullableFrom(bld, b.filter);
        if (!item) continue;
        bld.output = { ...bld.output, [item]: (bld.output[item] ?? 0) - 1 };
        b.item = item;
        b.stuck = 0;
    }

    for (const k of Object.keys(nextSplitters)) {
        const sp = nextSplitters[k];
        if (sp.item) continue;
        const behind = behindOf(unkey(k), sp.dir);
        const bld = buildingAt(work.buildings, behind);
        if (!bld || now < bld.startedAt + bld.buildMs) continue;
        if (isStorage(bld.type)) {
            const took = storeTake(slotsOf(bld), 1, sp.filter);
            if (took) {
                bld.slots = took.slots;
                sp.item = took.item;
                sp.stuck = 0;
            }
            continue;
        }
        const item = pullableFrom(bld, sp.filter);
        if (!item) continue;
        bld.output = { ...bld.output, [item]: (bld.output[item] ?? 0) - 1 };
        sp.item = item;
        sp.stuck = 0;
    }

    work.belts = nextBelts;
    work.splitters = nextSplitters;
    return { exported, exportItem, stored };
}