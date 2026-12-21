import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
    Belt, Building, BuildingType, BoostType, Coord, Dir, Drop, ItemType, PlayMode,
    ResourceType, Robot, RobotKind, ResourceNode, Splitter, Stats, StoreSlot, Tool, Turn,
} from '../game/types';
import {
    BUILDINGS, ALL_ITEMS, ENERGY_PACK, BASE_MAX_ENERGY, QUESTS, ROBOTS, RECIPES, BUFFER_CAP,
    BOOST_SLOTS, NODE_SPAWN_MS, DROP_CAP, DROP_TTL, TERMINAL_CELL, BELT, SPLITTER, DEMOLISH_REFUND, SLOT_CAP,
} from '../game/config';
import type { TickEvent } from '../game/economy';
import {
    tick as economyTick, unitPrice, buyUnitPrice, clampMult, maxEnergy, sellBonus, xpNeed,
    robotPrice, rushCost, questProgress,
} from '../game/economy';
import { initialNodes, makeDrops, occupied } from '../game/world';
import { footprint } from '../game/buildings';
import { key, rotateDir } from '../game/grid';
import { isStorage, emptySlots, slotsOf, storeAdd, storeTake, slotRoom } from '../game/storage';

interface GameState {
    money: number;
    inventory: Record<ItemType, number>;
    buildings: Building[];
    belts: Record<string, Belt>;
    splitters: Record<string, Splitter>;
    beltPhase: number;
    beltDir: Dir;
    nodes: ResourceNode[];
    drops: Drop[];
    robots: Robot[];
    playerCell: Coord;
    nextSpawnAt: number;
    energy: number;
    lastEnergyAt: number;
    market: Record<ItemType, number>;
    xp: number;
    level: number;
    lastTickAt: number;
    questIndex: number;
    stats: Stats;
    tutorialSeen: boolean;
    victorySeen: boolean;
    tool: Tool;
    marketOpen: boolean;
    marketRequest: number;
    insideId: string | null;
    flowCell: string | null;
    mode: PlayMode;
    muted: boolean;
    speed: 1 | 2;
    worldKey: number;
    setPlayerCell: (c: Coord) => void;
    setMode: (m: PlayMode) => void;
    setTool: (t: Tool) => void;
    rotateBelt: () => void;
    placeBelt: (x: number, y: number, dir: Dir) => boolean;
    placeSplitter: (x: number, y: number) => boolean;
    setBeltFilter: (k: string, filter: ItemType | null) => void;
    setBeltDir: (k: string, dir: Dir) => void;
    setSplitterDir: (k: string, dir: Dir) => void;
    setSplitterFilter: (k: string, filter: ItemType | null) => void;
    setSplitterOut: (k: string, turn: Turn, filter: ItemType | null) => void;
    moveSplitterPriority: (k: string, turn: Turn, delta: number) => void;
    demolishAt: (x: number, y: number) => { kind: 'belt' | 'splitter' | 'building'; refund: number } | null;
    hitNode: (id: string, dmg: number) => { destroyed: boolean; drops: Drop[]; type: ResourceType | null };
    pickDropsAt: (x: number, y: number, cap: number) => Drop[];
    dropBack: (item: ResourceType, n: number, x: number, y: number) => Drop[];
    addStock: (item: ItemType, n: number) => void;
    takeOutput: (id: string, cap: number) => { item: ItemType; n: number } | null;
    takeStored: (id: string, cap: number, prefer: ItemType | null) => { item: ItemType; n: number } | null;
    depositBuilding: (id: string, item: ItemType, n: number) => number;
    feedBuilding: (id: string) => number;
    collectOutput: (id: string) => number;
    setSlotFilter: (id: string, slot: number, filter: ItemType | null) => boolean;
    slotToStock: (id: string, slot: number) => number;
    stockToSlot: (id: string, slot: number) => number;
    setBoost: (id: string, slot: number, boost: BoostType | null) => boolean;
    placeBuilding: (type: BuildingType, x: number, y: number) => boolean;
    rushBuilding: (id: string) => boolean;
    buyRobot: (kind: RobotKind) => boolean;
    claimQuest: () => boolean;
    setMarketOpen: (v: boolean) => void;
    requestMarket: () => void;
    setInside: (id: string | null) => void;
    setFlowCell: (k: string | null) => void;
    sell: (item: ItemType, n: number) => number;
    buy: (item: ItemType, n: number) => boolean;
    buyEnergy: () => boolean;
    tick: (now: number) => TickEvent[];
    dismissTutorial: () => void;
    setVictorySeen: () => void;
    toggleMute: () => void;
    toggleSpeed: () => void;
    reset: () => void;
}

let dropSeq = 0;

function fresh() {
    const now = Date.now();
    const inventory = {} as Record<ItemType, number>;
    const market = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) { inventory[it] = 0; market[it] = 1; }
    const produced = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) produced[it] = 0;
    const playerCell: Coord = { x: 0, y: 0 };
    const belts: Record<string, Belt> = {};
    const splitters: Record<string, Splitter> = {};
    return {
        money: 1000, inventory, buildings: [] as Building[], belts, splitters, beltPhase: now, beltDir: 'E' as Dir,
        nodes: initialNodes([], belts, splitters, playerCell), drops: [] as Drop[], robots: [] as Robot[],
        playerCell, nextSpawnAt: now + NODE_SPAWN_MS,
        energy: BASE_MAX_ENERGY, lastEnergyAt: now, market, xp: 0, level: 1, lastTickAt: now,
        questIndex: 0,
        stats: { broken: 0, picked: 0, delivered: 0, exported: 0, stored: 0, produced, earned: 0, startedAt: now } as Stats,
        tutorialSeen: false, victorySeen: false,
        tool: null as Tool, marketOpen: false, insideId: null as string | null, flowCell: null as string | null,
        mode: 'move' as PlayMode,
    };
}

function levelUps(xp: number, level: number): { xp: number; level: number; events: TickEvent[] } {
    const events: TickEvent[] = [];
    while (xp >= xpNeed(level)) { xp -= xpNeed(level); level++; events.push({ kind: 'levelup', level }); }
    return { xp, level, events };
}
function inFootprint(b: Building, x: number, y: number): boolean {
    return footprint(b.type, b.x, b.y).some((c) => c.x === x && c.y === y);
}

export const useGameStore = create<GameState>()(
    persist(
        (set, get) => ({
            ...fresh(),
            marketRequest: 0, muted: false, speed: 1, worldKey: 0,

            setPlayerCell: (c) => { const p = get().playerCell; if (p.x !== c.x || p.y !== c.y) set({ playerCell: c }); },
            setMode: (m) => set({ mode: m }),
            setTool: (t) => set({ tool: t }),
            rotateBelt: () => set((s) => ({ beltDir: rotateDir(s.beltDir) })),

            placeBelt: (x, y, dir) => {
                const s = get();
                if (s.level < BELT.unlockLevel) return false;
                const k = key({ x, y });
                const existing = s.belts[k];
                if (existing) {
                    if (existing.dir === dir) return false;
                    set({ belts: { ...s.belts, [k]: { ...existing, dir } } });
                    return true;
                }
                if (s.money < BELT.price) return false;
                if (occupied(s.nodes, s.buildings, s.belts, s.splitters).has(k)) return false;
                if (s.playerCell.x === x && s.playerCell.y === y) return false;
                set({ money: s.money - BELT.price, belts: { ...s.belts, [k]: { dir, item: null, stuck: 0, filter: null } } });
                return true;
            },

            placeSplitter: (x, y) => {
                const s = get();
                if (s.level < SPLITTER.unlockLevel) return false;
                const k = key({ x, y });
                if (s.splitters[k]) return false;
                if (s.money < SPLITTER.price) return false;
                if (occupied(s.nodes, s.buildings, s.belts, s.splitters).has(k)) return false;
                if (s.playerCell.x === x && s.playerCell.y === y) return false;
                const sp: Splitter = {
                    dir: s.beltDir, item: null, stuck: 0, filter: null,
                    outFilters: { left: null, straight: null, right: null },
                    priority: ['straight', 'left', 'right'],
                };
                set({ money: s.money - SPLITTER.price, splitters: { ...s.splitters, [k]: sp } });
                return true;
            },

            setBeltFilter: (k, filter) => {
                const s = get();
                const b = s.belts[k];
                if (!b) return;
                const inventory = { ...s.inventory };
                let item = b.item;
                if (filter && item && item !== filter) { inventory[item] += 1; item = null; }
                set({ belts: { ...s.belts, [k]: { ...b, filter, item } }, inventory });
            },
            setBeltDir: (k, dir) => {
                const s = get();
                const b = s.belts[k];
                if (!b) return;
                set({ belts: { ...s.belts, [k]: { ...b, dir } } });
            },
            setSplitterDir: (k, dir) => {
                const s = get();
                const sp = s.splitters[k];
                if (!sp) return;
                set({ splitters: { ...s.splitters, [k]: { ...sp, dir } } });
            },
            setSplitterFilter: (k, filter) => {
                const s = get();
                const sp = s.splitters[k];
                if (!sp) return;
                const inventory = { ...s.inventory };
                let item = sp.item;
                if (filter && item && item !== filter) { inventory[item] += 1; item = null; }
                set({ splitters: { ...s.splitters, [k]: { ...sp, filter, item } }, inventory });
            },
            setSplitterOut: (k, turn, filter) => {
                const s = get();
                const sp = s.splitters[k];
                if (!sp) return;
                set({ splitters: { ...s.splitters, [k]: { ...sp, outFilters: { ...sp.outFilters, [turn]: filter } } } });
            },
            moveSplitterPriority: (k, turn, delta) => {
                const s = get();
                const sp = s.splitters[k];
                if (!sp) return;
                const arr = [...sp.priority];
                const i = arr.indexOf(turn);
                const j = i + delta;
                if (i < 0 || j < 0 || j >= arr.length) return;
                const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
                set({ splitters: { ...s.splitters, [k]: { ...sp, priority: arr } } });
            },

            demolishAt: (x, y) => {
                const s = get();
                const k = key({ x, y });
                if (s.belts[k]) {
                    const belts = { ...s.belts };
                    const cargo = belts[k].item;
                    delete belts[k];
                    const inventory = { ...s.inventory };
                    if (cargo) inventory[cargo] += 1;
                    set({ belts, inventory, money: s.money + BELT.refund });
                    return { kind: 'belt', refund: BELT.refund };
                }
                if (s.splitters[k]) {
                    const splitters = { ...s.splitters };
                    const cargo = splitters[k].item;
                    delete splitters[k];
                    const inventory = { ...s.inventory };
                    if (cargo) inventory[cargo] += 1;
                    set({ splitters, inventory, money: s.money + SPLITTER.refund });
                    return { kind: 'splitter', refund: SPLITTER.refund };
                }
                const b = s.buildings.find((x2) => inFootprint(x2, x, y));
                if (b) {
                    const refund = Math.round(BUILDINGS[b.type].price * DEMOLISH_REFUND);
                    const inventory = { ...s.inventory };
                    for (const it of Object.keys(b.input) as ItemType[]) inventory[it] += b.input[it] ?? 0;
                    for (const it of Object.keys(b.output) as ItemType[]) inventory[it] += b.output[it] ?? 0;
                    for (const sl of slotsOf(b)) if (sl.item && sl.n > 0) inventory[sl.item] += sl.n;
                    for (const bo of b.boosts) if (bo) inventory[bo] += 1;
                    set({ buildings: s.buildings.filter((x2) => x2.id !== b.id), inventory, money: s.money + refund, insideId: null });
                    return { kind: 'building', refund };
                }
                return null;
            },

            hitNode: (id, dmg) => {
                const s = get();
                const node = s.nodes.find((n) => n.id === id);
                if (!node) return { destroyed: false, drops: [], type: null };
                const hp = node.hp - dmg;
                if (hp > 0) { set({ nodes: s.nodes.map((n) => n.id === id ? { ...n, hp } : n) }); return { destroyed: false, drops: [], type: node.type }; }
                const now = Date.now();
                const drops = makeDrops(node, now);
                const room = Math.max(0, DROP_CAP - s.drops.length);
                const kept = drops.slice(0, room);
                set({
                    nodes: s.nodes.filter((n) => n.id !== id), drops: [...s.drops, ...kept],
                    stats: { ...s.stats, broken: s.stats.broken + 1 }, xp: s.xp + 3,
                });
                return { destroyed: true, drops: kept, type: node.type };
            },

            pickDropsAt: (x, y, cap) => {
                const s = get();
                const here = s.drops.filter((d) => d.x === x && d.y === y).slice(0, cap);
                if (here.length === 0) return [];
                const ids = new Set(here.map((d) => d.id));
                const inventory = { ...s.inventory };
                for (const d of here) inventory[d.type] += 1;
                const lv = levelUps(s.xp + here.length, s.level);
                set({ drops: s.drops.filter((d) => !ids.has(d.id)), inventory, stats: { ...s.stats, picked: s.stats.picked + here.length }, xp: lv.xp, level: lv.level });
                return here;
            },

            dropBack: (item, n, x, y) => {
                const s = get();
                const now = Date.now();
                const made: Drop[] = [];
                for (let i = 0; i < n && s.drops.length + made.length < DROP_CAP; i++) {
                    const a = (Math.PI * 2 * i) / Math.max(1, n) + Math.random() * 0.7;
                    made.push({ id: 'back' + now.toString(36) + (dropSeq++).toString(36), type: item, x, y, ox: Math.cos(a) * (5 + Math.random() * 6), oy: Math.sin(a) * (5 + Math.random() * 6), expiresAt: now + DROP_TTL });
                }
                if (made.length > 0) set({ drops: [...s.drops, ...made] });
                return made;
            },

            addStock: (item, n) => set((s) => ({ inventory: { ...s.inventory, [item]: s.inventory[item] + n } })),

            takeOutput: (id, cap) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return null;
                const item = (Object.keys(b.output) as ItemType[]).find((k) => (b.output[k] ?? 0) > 0);
                if (!item) return null;
                const n = Math.min(cap, b.output[item] ?? 0);
                set({ buildings: s.buildings.map((x) => x.id === id ? { ...x, output: { ...x.output, [item]: (x.output[item] ?? 0) - n } } : x) });
                return { item, n };
            },

            takeStored: (id, cap, prefer) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || !isStorage(b.type)) return null;
                const took = storeTake(slotsOf(b), cap, prefer);
                if (!took) return null;
                set({ buildings: s.buildings.map((x) => x.id === id ? { ...x, slots: took.slots } : x) });
                return { item: took.item, n: took.n };
            },

            depositBuilding: (id, item, n) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return 0;
                if (isStorage(b.type)) {
                    const res = storeAdd(slotsOf(b), item, n);
                    if (res.accepted <= 0) return 0;
                    set({ buildings: s.buildings.map((x) => x.id === id ? { ...x, slots: res.slots } : x), stats: { ...s.stats, delivered: s.stats.delivered + res.accepted, stored: s.stats.stored + res.accepted } });
                    return res.accepted;
                }
                const accept = Math.min(n, BUFFER_CAP - (b.input[item] ?? 0));
                if (accept <= 0) return 0;
                set({ buildings: s.buildings.map((x) => x.id === id ? { ...x, input: { ...x.input, [item]: (x.input[item] ?? 0) + accept } } : x), stats: { ...s.stats, delivered: s.stats.delivered + accept } });
                return accept;
            },

            feedBuilding: (id) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                const r = b ? RECIPES[b.type] : undefined;
                if (!b || !r) return 0;
                const inventory = { ...s.inventory };
                const input = { ...b.input };
                let moved = 0;
                for (const k of Object.keys(r.in) as ItemType[]) {
                    const want = Math.min(BUFFER_CAP - (input[k] ?? 0), (r.in[k] ?? 0) * 4, inventory[k]);
                    if (want > 0) { inventory[k] -= want; input[k] = (input[k] ?? 0) + want; moved += want; }
                }
                if (moved === 0) return 0;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, input } : x) });
                return moved;
            },

            collectOutput: (id) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return 0;
                const inventory = { ...s.inventory };
                let moved = 0;
                for (const k of Object.keys(b.output) as ItemType[]) { const n = b.output[k] ?? 0; if (n > 0) { inventory[k] += n; moved += n; } }
                if (moved === 0) return 0;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, output: {} } : x) });
                return moved;
            },

            setSlotFilter: (id, slot, filter) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || !isStorage(b.type)) return false;
                const slots = slotsOf(b).map((x) => ({ ...x }));
                if (slot < 0 || slot >= slots.length) return false;
                const cur = slots[slot];
                if (filter && cur.n > 0 && cur.item && cur.item !== filter) {
                    const inventory = { ...s.inventory };
                    inventory[cur.item] += cur.n; cur.n = 0; cur.item = null; cur.filter = filter;
                    set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, slots } : x) });
                    return true;
                }
                cur.filter = filter;
                set({ buildings: s.buildings.map((x) => x.id === id ? { ...x, slots } : x) });
                return true;
            },

            slotToStock: (id, slot) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || !isStorage(b.type)) return 0;
                const slots = slotsOf(b).map((x) => ({ ...x }));
                const cur = slots[slot];
                if (!cur || !cur.item || cur.n <= 0) return 0;
                const n = cur.n;
                const inventory = { ...s.inventory };
                inventory[cur.item] += n; cur.n = 0; cur.item = null;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, slots } : x) });
                return n;
            },

            stockToSlot: (id, slot) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || !isStorage(b.type)) return 0;
                const slots = slotsOf(b).map((x) => ({ ...x }));
                const cur = slots[slot];
                if (!cur) return 0;
                const want = cur.filter ?? cur.item;
                const inventory = { ...s.inventory };
                let item: ItemType | null = want;
                if (!item) item = (Object.keys(inventory) as ItemType[]).find((it) => inventory[it] > 0 && slotRoom(cur, it) > 0) ?? null;
                if (!item) return 0;
                const room = slotRoom(cur, item);
                const n = Math.min(room, inventory[item]);
                if (n <= 0) return 0;
                inventory[item] -= n; cur.item = item; cur.n += n;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, slots } : x), stats: { ...s.stats, stored: s.stats.stored + n } });
                return n;
            },

            setBoost: (id, slot, boost) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || slot < 0 || slot >= BOOST_SLOTS) return false;
                const inventory = { ...s.inventory };
                const boosts = [...b.boosts];
                const old = boosts[slot];
                if (old) inventory[old] += 1;
                if (boost) { if (inventory[boost] <= 0) return false; inventory[boost] -= 1; }
                boosts[slot] = boost;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, boosts } : x) });
                return true;
            },

            placeBuilding: (type, x, y) => {
                const s = get();
                const cfg = BUILDINGS[type];
                if (cfg.unlockLevel && s.level < cfg.unlockLevel) return false;
                if (s.money < cfg.price) return false;
                const cells = footprint(type, x, y);
                if (s.nodes.some((n) => cells.some((c) => c.x === n.x && c.y === n.y))) return false;
                if (cells.some((c) => s.belts[key(c)] || s.splitters[key(c)])) return false;
                const b: Building = {
                    id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
                    type, x, y, startedAt: Date.now(), buildMs: cfg.buildMs,
                    builtNotified: false, cycleStartedAt: null, input: {}, output: {},
                    boosts: Array.from({ length: BOOST_SLOTS }, () => null),
                    slots: isStorage(type) ? emptySlots(type) : undefined,
                };
                set({ money: s.money - cfg.price, buildings: [...s.buildings, b], tool: null });
                return true;
            },

            rushBuilding: (id) => {
                const s = get();
                const now = Date.now();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || now >= b.startedAt + b.buildMs) return false;
                const cost = rushCost(b, now);
                if (s.money < cost) return false;
                set({ money: s.money - cost, buildings: s.buildings.map((x) => x.id === id ? { ...x, startedAt: now - x.buildMs } : x) });
                return true;
            },

            buyRobot: (kind) => {
                const s = get();
                const count = s.robots.filter((r) => r.kind === kind).length;
                if (count >= ROBOTS[kind].max) return false;
                const price = robotPrice(kind, count);
                if (s.money < price) return false;
                set({ money: s.money - price, robots: [...s.robots, { id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), kind }] });
                return true;
            },

            claimQuest: () => {
                const s = get();
                const q = QUESTS[s.questIndex];
                if (!q) return false;
                if (questProgress(q, s, Date.now()) < q.target) return false;
                const lv = levelUps(s.xp + q.xp, s.level);
                const nextIndex = s.questIndex + 1;
                set({ money: s.money + q.money, xp: lv.xp, level: lv.level, questIndex: nextIndex, victorySeen: nextIndex >= QUESTS.length ? false : s.victorySeen });
                return true;
            },

            setMarketOpen: (v) => set({ marketOpen: v }),
            requestMarket: () => set((s) => ({ marketRequest: s.marketRequest + 1 })),
            setInside: (id) => set({ insideId: id }),
            setFlowCell: (k) => set({ flowCell: k }),

            sell: (item, n) => {
                const s = get();
                n = Math.min(n, s.inventory[item]);
                if (n <= 0) return 0;
                const revenue = Math.round(unitPrice(s.market[item], item) * n * sellBonus(s.level));
                const lv = levelUps(s.xp + n, s.level);
                set({
                    money: s.money + revenue, inventory: { ...s.inventory, [item]: s.inventory[item] - n },
                    market: { ...s.market, [item]: clampMult(s.market[item] * Math.max(0.5, 1 - 0.025 * n)) },
                    stats: { ...s.stats, earned: s.stats.earned + revenue }, xp: lv.xp, level: lv.level,
                });
                return revenue;
            },

            buy: (item, n) => {
                const s = get();
                const cost = buyUnitPrice(s.market[item], item) * n;
                if (s.money < cost || n <= 0) return false;
                set({ money: s.money - cost, inventory: { ...s.inventory, [item]: s.inventory[item] + n }, market: { ...s.market, [item]: clampMult(s.market[item] * (1 + 0.03 * n)) } });
                return true;
            },

            buyEnergy: () => {
                const s = get();
                const max = maxEnergy(s.buildings, Date.now());
                if (s.money < ENERGY_PACK.price || s.energy >= max) return false;
                set({ money: s.money - ENERGY_PACK.price, energy: Math.min(max, s.energy + ENERGY_PACK.amount) });
                return true;
            },

            tick: (now) => {
                const { patch, events } = economyTick(get(), now);
                if (patch) set(patch);
                let any = false;
                const s = get();
                const produced = { ...s.stats.produced };
                for (const e of events) if (e.kind === 'produced') { produced[e.item] += e.count; any = true; }
                if (any) set({ stats: { ...s.stats, produced } });
                return events;
            },

            dismissTutorial: () => set({ tutorialSeen: true }),
            setVictorySeen: () => set({ victorySeen: true }),
            toggleMute: () => set((s) => ({ muted: !s.muted })),
            toggleSpeed: () => set((s) => ({ speed: s.speed === 1 ? 2 : 1 })),
            reset: () => set((s) => ({ ...fresh(), worldKey: s.worldKey + 1 })),
        }),
        {
            name: 'fabrika-save-v3',
            version: 5,
            migrate: (persisted) => {
                const p = persisted as Partial<GameState>;
                if (!p.splitters) p.splitters = {};
                if (p.belts) {
                    for (const k of Object.keys(p.belts)) {
                        const b = p.belts[k];
                        if (b.filter === undefined) p.belts[k] = { ...b, filter: null };
                    }
                }
                if (p.buildings) {
                    p.buildings = p.buildings.map((b) => isStorage(b.type) && (!b.slots || b.slots.length === 0) ? { ...b, slots: emptySlots(b.type) } : b);
                }
                if (p.stats && p.stats.stored === undefined) p.stats = { ...p.stats, stored: 0 };
                return p as GameState;
            },
            partialize: (s) => ({
                money: s.money, inventory: s.inventory, buildings: s.buildings, belts: s.belts, splitters: s.splitters, beltPhase: s.beltPhase,
                beltDir: s.beltDir, nodes: s.nodes, drops: s.drops, robots: s.robots, playerCell: s.playerCell,
                nextSpawnAt: s.nextSpawnAt, energy: s.energy, lastEnergyAt: s.lastEnergyAt, market: s.market,
                xp: s.xp, level: s.level, lastTickAt: s.lastTickAt, questIndex: s.questIndex, stats: s.stats,
                tutorialSeen: s.tutorialSeen, victorySeen: s.victorySeen, mode: s.mode, muted: s.muted, speed: s.speed,
            }),
        },
    ),
);

export function buildingAt(buildings: Building[], x: number, y: number): Building | null {
    for (const b of buildings) if (inFootprint(b, x, y)) return b;
    return null;
}
export function isReservedCell(x: number, y: number): boolean {
    if (x === TERMINAL_CELL.x && y === TERMINAL_CELL.y) return true;
    return Math.abs(x - TERMINAL_CELL.x) + Math.abs(y - TERMINAL_CELL.y) === 1;
}
export { SLOT_CAP };
export type { StoreSlot };