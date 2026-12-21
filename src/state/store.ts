import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
    Building, BuildingType, BoostType, Coord, Drop, ItemType, PlayMode, ResourceType, Robot, RobotKind, ResourceNode, Stats,
} from '../game/types';
import {
    BUILDINGS, ALL_ITEMS, ENERGY_PACK, BASE_MAX_ENERGY, QUESTS, ROBOTS, RECIPES, BUFFER_CAP,
    BOOST_SLOTS, NODE_SPAWN_MS, DROP_CAP, TERMINAL_CELL,
} from '../game/config';
import type { TickEvent } from '../game/economy';
import {
    tick as economyTick, unitPrice, buyUnitPrice, clampMult, maxEnergy, sellBonus, xpNeed,
    robotPrice, rushCost, questProgress,
} from '../game/economy';
import { initialNodes, makeDrops } from '../game/world';
import { footprint } from '../game/buildings';

interface GameState {
    money: number;
    inventory: Record<ItemType, number>;
    buildings: Building[];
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
    placing: BuildingType | null;
    marketOpen: boolean;
    insideId: string | null;
    mode: PlayMode;
    muted: boolean;
    speed: 1 | 2;
    worldKey: number;
    setPlayerCell: (c: Coord) => void;
    setMode: (m: PlayMode) => void;
    hitNode: (id: string, dmg: number) => { destroyed: boolean; drops: Drop[]; type: ResourceType | null };
    pickDropsAt: (x: number, y: number, cap: number) => Drop[];
    addStock: (item: ItemType, n: number) => void;
    takeOutput: (id: string, cap: number) => { item: ItemType; n: number } | null;
    depositBuilding: (id: string, item: ItemType, n: number) => number;
    feedBuilding: (id: string) => number;
    collectOutput: (id: string) => number;
    setBoost: (id: string, slot: number, boost: BoostType | null) => boolean;
    setPlacing: (t: BuildingType | null) => void;
    placeBuilding: (type: BuildingType, x: number, y: number) => boolean;
    rushBuilding: (id: string) => boolean;
    buyRobot: (kind: RobotKind) => boolean;
    claimQuest: () => boolean;
    setMarketOpen: (v: boolean) => void;
    setInside: (id: string | null) => void;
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

function fresh() {
    const now = Date.now();
    const inventory = {} as Record<ItemType, number>;
    const market = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) { inventory[it] = 0; market[it] = 1; }
    const produced = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) produced[it] = 0;
    const playerCell: Coord = { x: 0, y: 0 };
    return {
        money: 1000, inventory, buildings: [] as Building[],
        nodes: initialNodes([], playerCell), drops: [] as Drop[], robots: [] as Robot[],
        playerCell, nextSpawnAt: now + NODE_SPAWN_MS,
        energy: BASE_MAX_ENERGY, lastEnergyAt: now, market, xp: 0, level: 1, lastTickAt: now,
        questIndex: 0,
        stats: { broken: 0, picked: 0, delivered: 0, produced, earned: 0, startedAt: now } as Stats,
        tutorialSeen: false, victorySeen: false,
        placing: null as BuildingType | null, marketOpen: false, insideId: null as string | null,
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
            muted: false,
            speed: 1,
            worldKey: 0,

            setPlayerCell: (c) => {
                const p = get().playerCell;
                if (p.x !== c.x || p.y !== c.y) set({ playerCell: c });
            },
            setMode: (m) => set({ mode: m }),

            hitNode: (id, dmg) => {
                const s = get();
                const node = s.nodes.find((n) => n.id === id);
                if (!node) return { destroyed: false, drops: [], type: null };
                const hp = node.hp - dmg;
                if (hp > 0) {
                    set({ nodes: s.nodes.map((n) => n.id === id ? { ...n, hp } : n) });
                    return { destroyed: false, drops: [], type: node.type };
                }
                const now = Date.now();
                const drops = makeDrops(node, now);
                const room = Math.max(0, DROP_CAP - s.drops.length);
                const kept = drops.slice(0, room);
                set({
                    nodes: s.nodes.filter((n) => n.id !== id),
                    drops: [...s.drops, ...kept],
                    stats: { ...s.stats, broken: s.stats.broken + 1 },
                    xp: s.xp + 3,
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
                set({
                    drops: s.drops.filter((d) => !ids.has(d.id)),
                    inventory,
                    stats: { ...s.stats, picked: s.stats.picked + here.length },
                    xp: lv.xp, level: lv.level,
                });
                return here;
            },

            addStock: (item, n) => set((s) => ({ inventory: { ...s.inventory, [item]: s.inventory[item] + n } })),

            takeOutput: (id, cap) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return null;
                const item = (Object.keys(b.output) as ItemType[]).find((k) => (b.output[k] ?? 0) > 0);
                if (!item) return null;
                const n = Math.min(cap, b.output[item] ?? 0);
                set({
                    buildings: s.buildings.map((x) => x.id === id ? { ...x, output: { ...x.output, [item]: (x.output[item] ?? 0) - n } } : x),
                });
                return { item, n };
            },

            depositBuilding: (id, item, n) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return 0;
                const accept = Math.min(n, BUFFER_CAP - (b.input[item] ?? 0));
                if (accept <= 0) return 0;
                set({
                    buildings: s.buildings.map((x) => x.id === id ? { ...x, input: { ...x.input, [item]: (x.input[item] ?? 0) + accept } } : x),
                    stats: { ...s.stats, delivered: s.stats.delivered + accept },
                });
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
                for (const k of Object.keys(b.output) as ItemType[]) {
                    const n = b.output[k] ?? 0;
                    if (n > 0) { inventory[k] += n; moved += n; }
                }
                if (moved === 0) return 0;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, output: {} } : x) });
                return moved;
            },

            setBoost: (id, slot, boost) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || slot < 0 || slot >= BOOST_SLOTS) return false;
                const inventory = { ...s.inventory };
                const boosts = [...b.boosts];
                const old = boosts[slot];
                if (old) inventory[old] += 1;
                if (boost) {
                    if (inventory[boost] <= 0) return false;
                    inventory[boost] -= 1;
                }
                boosts[slot] = boost;
                set({ inventory, buildings: s.buildings.map((x) => x.id === id ? { ...x, boosts } : x) });
                return true;
            },

            setPlacing: (t) => set({ placing: t }),

            placeBuilding: (type, x, y) => {
                const s = get();
                const cfg = BUILDINGS[type];
                if (cfg.unlockLevel && s.level < cfg.unlockLevel) return false;
                if (s.money < cfg.price) return false;
                const cells = footprint(type, x, y);
                if (s.nodes.some((n) => cells.some((c) => c.x === n.x && c.y === n.y))) return false;
                const b: Building = {
                    id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
                    type, x, y, startedAt: Date.now(), buildMs: cfg.buildMs,
                    builtNotified: false, cycleStartedAt: null, input: {}, output: {},
                    boosts: Array.from({ length: BOOST_SLOTS }, () => null),
                };
                set({ money: s.money - cfg.price, buildings: [...s.buildings, b], placing: null });
                return true;
            },

            rushBuilding: (id) => {
                const s = get();
                const now = Date.now();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || now >= b.startedAt + b.buildMs) return false;
                const cost = rushCost(b, now);
                if (s.money < cost) return false;
                set({
                    money: s.money - cost,
                    buildings: s.buildings.map((x) => x.id === id ? { ...x, startedAt: now - x.buildMs } : x),
                });
                return true;
            },

            buyRobot: (kind) => {
                const s = get();
                const count = s.robots.filter((r) => r.kind === kind).length;
                if (count >= ROBOTS[kind].max) return false;
                const price = robotPrice(kind, count);
                if (s.money < price) return false;
                set({
                    money: s.money - price,
                    robots: [...s.robots, { id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), kind }],
                });
                return true;
            },

            claimQuest: () => {
                const s = get();
                const q = QUESTS[s.questIndex];
                if (!q) return false;
                if (questProgress(q, s, Date.now()) < q.target) return false;
                const lv = levelUps(s.xp + q.xp, s.level);
                set({ money: s.money + q.money, xp: lv.xp, level: lv.level, questIndex: s.questIndex + 1 });
                return true;
            },

            setMarketOpen: (v) => set({ marketOpen: v }),
            setInside: (id) => set({ insideId: id }),

            sell: (item, n) => {
                const s = get();
                n = Math.min(n, s.inventory[item]);
                if (n <= 0) return 0;
                const revenue = Math.round(unitPrice(s.market[item], item) * n * sellBonus(s.level));
                const lv = levelUps(s.xp + n, s.level);
                set({
                    money: s.money + revenue,
                    inventory: { ...s.inventory, [item]: s.inventory[item] - n },
                    market: { ...s.market, [item]: clampMult(s.market[item] * Math.max(0.5, 1 - 0.025 * n)) },
                    stats: { ...s.stats, earned: s.stats.earned + revenue },
                    xp: lv.xp, level: lv.level,
                });
                return revenue;
            },

            buy: (item, n) => {
                const s = get();
                const cost = buyUnitPrice(s.market[item], item) * n;
                if (s.money < cost || n <= 0) return false;
                set({
                    money: s.money - cost,
                    inventory: { ...s.inventory, [item]: s.inventory[item] + n },
                    market: { ...s.market, [item]: clampMult(s.market[item] * (1 + 0.03 * n)) },
                });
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
            name: 'fabrika-save-v2',
            version: 2,
            partialize: (s) => ({
                money: s.money, inventory: s.inventory, buildings: s.buildings, nodes: s.nodes, drops: s.drops,
                robots: s.robots, playerCell: s.playerCell, nextSpawnAt: s.nextSpawnAt,
                energy: s.energy, lastEnergyAt: s.lastEnergyAt, market: s.market,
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