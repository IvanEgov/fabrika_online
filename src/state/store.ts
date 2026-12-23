import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
    Belt, Building, BuildingType, BoostType, Coord, Dir, Drop, ItemType, PlayMode, Research,
    ResourceType, Robot, RobotKind, ResourceNode, Skills, SkillKey, Splitter, Tunnel, Stats, TechId, Tool, Turn,
} from '../game/types';
import {
    BUILDINGS, ALL_ITEMS, ENERGY_PACK, QUESTS, ROBOTS, RECIPES, BUFFER_CAP, START_MONEY,
    BOOST_SLOTS, NODE_SPAWN_MS, DROP_CAP, DROP_TTL, TERMINAL_CELL, BELT, SPLITTER, TUNNEL,
    DEMOLISH_REFUND, SLOT_CAP, MAP_RADIUS, SKILL_POINT_PER_LEVEL, SKILL_MAX, RESPEC_COST,
    FUEL_GENERATORS, SELL_IMPACT,
} from '../game/config';
import type { TickEvent } from '../game/economy';
import {
    tick as economyTick, unitPrice, buyUnitPrice, clampMult, xpNeed, robotPrice, rushCost, questProgress,
} from '../game/economy';
import { initialNodes, makeDrops, buildBlocked, spawnNode } from '../game/world';
import { footprint } from '../game/buildings';
import { key, rotateDir } from '../game/grid';
import { isStorage, emptySlots, slotsOf, storeAdd, storeTake, slotRoom, storedTotal } from '../game/storage';
import { emptySkills, expansionCost, nextRadius, totalSpent } from '../game/skills';
import { TECH_BY_ID, techReady, buildingTech } from '../game/techs';
import { computeBonuses } from '../game/bonuses';
import { extraCost as getExtraCost } from '../game/buildingCosts';
import { batteryCap } from '../game/power';

interface GameState {
    money: number;
    inventory: Record<ItemType, number>;
    buildings: Building[];
    belts: Record<string, Belt>;
    splitters: Record<string, Splitter>;
    tunnels: Record<string, Tunnel>;
    tunnelDraft: Coord | null;
    beltPhase: number;
    beltDir: Dir;
    islandRadius: number;
    skills: Skills;
    skillPoints: number;
    techs: TechId[];
    research: Research | null;
    lastIncomeAt: number;
    lastUpkeepAt: number;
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
    skillsOpen: boolean;
    techOpen: boolean;
    mode: PlayMode;
    muted: boolean;
    speed: 1 | 2;
    worldKey: number;
    cloudBusy: boolean;
    cloudMsg: string;
    setPlayerCell: (c: Coord) => void;
    setMode: (m: PlayMode) => void;
    setTool: (t: Tool) => void;
    rotateBelt: () => void;
    placeBelt: (x: number, y: number, dir: Dir) => boolean;
    placeSplitter: (x: number, y: number) => boolean;
    placeTunnel: (x: number, y: number) => 'draft' | 'placed' | 'fail';
    cancelTunnel: () => void;
    setTunnelFilter: (k: string, filter: ItemType | null) => void;
    setBeltFilter: (k: string, filter: ItemType | null) => void;
    setBeltDir: (k: string, dir: Dir) => void;
    setSplitterDir: (k: string, dir: Dir) => void;
    setSplitterFilter: (k: string, filter: ItemType | null) => void;
    setSplitterOut: (k: string, turn: Turn, filter: ItemType | null) => void;
    moveSplitterPriority: (k: string, turn: Turn, delta: number) => void;
    expandIsland: () => boolean;
    spendSkill: (key: SkillKey) => boolean;
    respecSkills: () => boolean;
    setSkillsOpen: (v: boolean) => void;
    setTechOpen: (v: boolean) => void;
    startResearch: (id: TechId) => boolean;
    demolishAt: (x: number, y: number) => { kind: 'belt' | 'splitter' | 'tunnel' | 'building'; refund: number } | null;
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
    cloudSave: (userId: string) => Promise<boolean>;
    cloudLoad: (userId: string) => Promise<boolean>;
    dismissTutorial: () => void;
    setVictorySeen: () => void;
    toggleMute: () => void;
    toggleSpeed: () => void;
    reset: () => void;
}

let dropSeq = 0;

function finite(n: unknown, fallback: number): number {
    return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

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
    const tunnels: Record<string, Tunnel> = {};
    return {
        money: START_MONEY, inventory, buildings: [] as Building[], belts, splitters, tunnels,
        tunnelDraft: null as Coord | null, beltPhase: now, beltDir: 'E' as Dir,
        islandRadius: MAP_RADIUS, skills: emptySkills(), skillPoints: 0,
        techs: [] as TechId[], research: null as Research | null,
        lastIncomeAt: now, lastUpkeepAt: now,
        nodes: initialNodes([], belts, splitters, playerCell, MAP_RADIUS), drops: [] as Drop[], robots: [] as Robot[],
        playerCell, nextSpawnAt: now + NODE_SPAWN_MS,
        energy: 30, lastEnergyAt: now, market, xp: 0, level: 1, lastTickAt: now,
        questIndex: 0,
        stats: { broken: 0, picked: 0, delivered: 0, exported: 0, stored: 0, produced, earned: 0, spentUpkeep: 0, startedAt: now } as Stats,
        tutorialSeen: false, victorySeen: false,
        tool: null as Tool, marketOpen: false, insideId: null as string | null,
        flowCell: null as string | null, skillsOpen: false, techOpen: false,
        mode: 'move' as PlayMode,
    };
}

function normalizePersisted(p: Partial<GameState>): Partial<GameState> {
    const now = Date.now();
    const inventory = { ...(p.inventory ?? {}) } as Record<ItemType, number>;
    const market = { ...(p.market ?? {}) } as Record<ItemType, number>;
    for (const it of ALL_ITEMS) {
        inventory[it] = finite(inventory[it], 0);
        market[it] = finite(market[it], 1);
    }
    p.inventory = inventory;
    p.market = market;

    const raw = (p.stats ?? {}) as Partial<Stats>;
    const produced = { ...(raw.produced ?? {}) } as Record<ItemType, number>;
    for (const it of ALL_ITEMS) produced[it] = finite(produced[it], 0);
    p.stats = {
        broken: finite(raw.broken, 0), picked: finite(raw.picked, 0), delivered: finite(raw.delivered, 0),
        exported: finite(raw.exported, 0), stored: finite(raw.stored, 0), earned: finite(raw.earned, 0),
        spentUpkeep: finite(raw.spentUpkeep, 0), startedAt: finite(raw.startedAt, now), produced,
    } as Stats;

    p.money = finite(p.money, START_MONEY);
    p.xp = finite(p.xp, 0);
    p.level = Math.max(1, finite(p.level, 1));
    p.energy = finite(p.energy, 30);
    p.lastEnergyAt = finite(p.lastEnergyAt, now);
    p.lastTickAt = finite(p.lastTickAt, now);
    p.beltPhase = finite(p.beltPhase, now);
    p.nextSpawnAt = finite(p.nextSpawnAt, now);
    p.lastIncomeAt = finite(p.lastIncomeAt, now);
    p.lastUpkeepAt = finite(p.lastUpkeepAt, now);
    p.islandRadius = finite(p.islandRadius, MAP_RADIUS);
    p.questIndex = finite(p.questIndex, 0);

    const base = emptySkills();
    const skills = { ...base, ...(p.skills ?? {}) } as Skills;
    for (const k of Object.keys(base) as SkillKey[]) skills[k] = finite(skills[k], 0);
    p.skills = skills;
    p.skillPoints = finite(p.skillPoints, Math.max(0, (p.level ?? 1) - 1 - totalSpent(skills)));

    p.techs = (p.techs ?? []).filter((t) => TECH_BY_ID[t] !== undefined);
    if (p.research && !TECH_BY_ID[p.research.id]) p.research = null;
    if (p.research === undefined) p.research = null;
    if (!p.belts) p.belts = {};
    if (!p.splitters) p.splitters = {};
    if (!p.tunnels) p.tunnels = {};
    p.tunnelDraft = null;
    if (!p.buildings) p.buildings = [];
    if (!p.nodes) p.nodes = [];
    if (!p.drops) p.drops = [];
    if (!p.robots) p.robots = [];
    if (!p.playerCell) p.playerCell = { x: 0, y: 0 };

    for (const k of Object.keys(p.belts)) {
        const b = p.belts[k];
        if (b.filter === undefined) p.belts[k] = { ...b, filter: null };
    }
    p.buildings = p.buildings
        .filter((b) => BUILDINGS[b.type] !== undefined)
        .map((b) => (isStorage(b.type) && (!b.slots || b.slots.length === 0) ? { ...b, slots: emptySlots(b.type) } : b));
    return p;
}

function levelUps(xp: number, level: number, points: number): { xp: number; level: number; points: number; events: TickEvent[] } {
    const events: TickEvent[] = [];
    let guard = 0;
    while (xp >= xpNeed(level) && guard < 200) {
        xp -= xpNeed(level);
        level++;
        points += SKILL_POINT_PER_LEVEL;
        events.push({ kind: 'levelup', level });
        guard++;
    }
    return { xp, level, points, events };
}

function inFootprint(b: Building, x: number, y: number): boolean {
    return footprint(b.type, b.x, b.y).some((c) => c.x === x && c.y === y);
}

export function availableOf(s: { inventory: Record<ItemType, number>; buildings: Building[] }): Record<ItemType, number> {
    const stored = storedTotal(s.buildings);
    const out = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) out[it] = (s.inventory[it] ?? 0) + (stored[it] ?? 0);
    return out;
}

function takeExtra(
    inventory: Record<ItemType, number>,
    buildings: Building[],
    need: { frame: number; glue: number; tools: number },
): { taken: Partial<Record<'frame' | 'glue' | 'tools', number>>; ok: boolean } {
    const taken: Partial<Record<'frame' | 'glue' | 'tools', number>> = {};
    for (const k of ['frame', 'glue', 'tools'] as const) {
        const left = need[k];
        if (!left) { taken[k] = 0; continue; }
        let remain = left;
        const fromInv = Math.min(inventory[k] ?? 0, remain);
        inventory[k] = (inventory[k] ?? 0) - fromInv;
        remain -= fromInv;
        if (remain > 0) {
            for (const b of buildings) {
                if (remain <= 0) break;
                if (!b.slots) continue;
                for (const sl of b.slots) {
                    if (remain <= 0) break;
                    if (sl.item !== k || sl.n <= 0) continue;
                    const take = Math.min(sl.n, remain);
                    sl.n -= take;
                    if (sl.n === 0) sl.item = null;
                    remain -= take;
                }
            }
        }
        taken[k] = left - remain;
        if (remain > 0) return { taken, ok: false };
    }
    return { taken, ok: true };
}

function hasExtra(inventory: Record<ItemType, number>, buildings: Building[], need: { frame: number; glue: number; tools: number }): boolean {
    const stored = storedTotal(buildings);
    for (const k of ['frame', 'glue', 'tools'] as const) {
        if (!need[k]) continue;
        if ((inventory[k] ?? 0) + (stored[k] ?? 0) < need[k]) return false;
    }
    return true;
}

export const useGameStore = create<GameState>()(
    persist(
        (set, get) => ({
            ...fresh(),
            marketRequest: 0, muted: false, speed: 1, worldKey: 0, cloudBusy: false, cloudMsg: '',

            setPlayerCell: (c) => { const p = get().playerCell; if (p.x !== c.x || p.y !== c.y) set({ playerCell: c }); },
            setMode: (m) => set({ mode: m }),
            setTool: (t) => set({ tool: t, tunnelDraft: null }),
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
                if (buildBlocked(s.nodes, s.buildings, s.belts, s.splitters).has(k)) return false;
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
                if (buildBlocked(s.nodes, s.buildings, s.belts, s.splitters).has(k)) return false;
                if (s.playerCell.x === x && s.playerCell.y === y) return false;
                const sp: Splitter = {
                    dir: s.beltDir, item: null, stuck: 0, filter: null,
                    outFilters: { left: null, straight: null, right: null },
                    priority: ['straight', 'left', 'right'],
                };
                set({ money: s.money - SPLITTER.price, splitters: { ...s.splitters, [k]: sp } });
                return true;
            },

            placeTunnel: (x, y) => {
                const s = get();
                if (!s.techs.includes('mechanics')) return 'fail';
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const k = key({ x, y });
                if (s.tunnels[k]) return 'fail';
                if (x === TERMINAL_CELL.x && y === TERMINAL_CELL.y) return 'fail';

                if (!s.tunnelDraft) {
                    if (s.money < TUNNEL.price) return 'fail';
                    set({ tunnelDraft: { x, y } });
                    return 'draft';
                }
                const a = s.tunnelDraft;
                const dist = Math.abs(a.x - x) + Math.abs(a.y - y);
                if (dist === 0) { set({ tunnelDraft: null }); return 'fail'; }
                if (dist > bon.tunnelRange) return 'fail';
                const dir: Dir = x > a.x ? 'E' : x < a.x ? 'W' : y > a.y ? 'S' : 'N';
                const aligned = (dir === 'E' || dir === 'W') ? a.y === y : a.x === x;
                if (!aligned) return 'fail';
                if (s.money < TUNNEL.price) return 'fail';
                const tn: Tunnel = { dir, exit: { x, y }, item: null, stuck: 0, filter: null };
                set({ money: s.money - TUNNEL.price, tunnels: { ...s.tunnels, [key(a)]: tn }, tunnelDraft: null });
                return 'placed';
            },

            cancelTunnel: () => set({ tunnelDraft: null }),

            setTunnelFilter: (k, filter) => {
                const s = get();
                const tn = s.tunnels[k];
                if (!tn) return;
                const inventory = { ...s.inventory };
                let item = tn.item;
                if (filter && item && item !== filter) { inventory[item] += 1; item = null; }
                set({ tunnels: { ...s.tunnels, [k]: { ...tn, filter, item } }, inventory });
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

            expandIsland: () => {
                const s = get();
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                if (s.islandRadius >= bon.maxRadius) return false;
                const cost = Math.round(expansionCost(s.islandRadius) * (1 - bon.expandDiscount));
                if (s.money < cost) return false;
                const radius = Math.min(bon.maxRadius, nextRadius(s.islandRadius));
                let nodes = s.nodes;
                for (let i = 0; i < 12; i++) {
                    const n = spawnNode(nodes, s.buildings, s.belts, s.splitters, s.playerCell, radius, bon.hpDelta);
                    if (!n) break;
                    nodes = [...nodes, n];
                }
                const lv = levelUps(s.xp + 60 * bon.xp, s.level, s.skillPoints);
                set({ money: s.money - cost, islandRadius: radius, nodes, xp: lv.xp, level: lv.level, skillPoints: lv.points });
                return true;
            },

            spendSkill: (skill) => {
                const s = get();
                if (s.skillPoints <= 0) return false;
                const cur = s.skills[skill] ?? 0;
                if (cur >= SKILL_MAX) return false;
                set({ skills: { ...s.skills, [skill]: cur + 1 }, skillPoints: s.skillPoints - 1 });
                return true;
            },

            respecSkills: () => {
                const s = get();
                const spent = totalSpent(s.skills);
                if (spent === 0 || s.money < RESPEC_COST) return false;
                set({ money: s.money - RESPEC_COST, skills: emptySkills(), skillPoints: s.skillPoints + spent });
                return true;
            },

            setSkillsOpen: (v) => set({ skillsOpen: v }),
            setTechOpen: (v) => set({ techOpen: v }),

            startResearch: (id) => {
                const s = get();
                if (s.research) return false;
                if (s.techs.includes(id)) return false;
                const t = TECH_BY_ID[id];
                if (!t || !techReady(id, s.techs)) return false;
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const discount = Math.min(0.5, (s.skills.research_fund ?? 0) * 0.04);
                const price = Math.round(t.money * (1 - discount));
                if (s.money < price) return false;
                const avail = availableOf(s);
                for (const k of Object.keys(t.cost) as ItemType[]) {
                    if (avail[k] < (t.cost[k] ?? 0)) return false;
                }
                const inventory = { ...s.inventory };
                const buildings = s.buildings.map((b) => ({ ...b, slots: b.slots ? b.slots.map((x) => ({ ...x })) : undefined }));
                for (const k of Object.keys(t.cost) as ItemType[]) {
                    let need = t.cost[k] ?? 0;
                    const fromInv = Math.min(inventory[k] ?? 0, need);
                    inventory[k] -= fromInv;
                    need -= fromInv;
                    if (need <= 0) continue;
                    for (const b of buildings) {
                        if (!b.slots) continue;
                        for (const sl of b.slots) {
                            if (need <= 0) break;
                            if (sl.item !== k || sl.n <= 0) continue;
                            const take = Math.min(sl.n, need);
                            sl.n -= take;
                            need -= take;
                            if (sl.n === 0) sl.item = null;
                        }
                    }
                }
                set({
                    money: s.money - price, inventory, buildings,
                    research: { id, startedAt: Date.now(), ms: Math.max(3000, t.ms / bon.research) },
                });
                return true;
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
                const tnEntry = Object.keys(s.tunnels).find((ek) => ek === k || key(s.tunnels[ek].exit) === k);
                if (tnEntry) {
                    const tunnels = { ...s.tunnels };
                    const cargo = tunnels[tnEntry].item;
                    delete tunnels[tnEntry];
                    const inventory = { ...s.inventory };
                    if (cargo) inventory[cargo] += 1;
                    set({ tunnels, inventory, money: s.money + TUNNEL.refund });
                    return { kind: 'tunnel', refund: TUNNEL.refund };
                }
                const b = s.buildings.find((x2) => inFootprint(x2, x, y));
                if (b) {
                    const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                    const refund = Math.round(BUILDINGS[b.type].price * (1 - bon.buildDiscount) * DEMOLISH_REFUND);
                    const inventory = { ...s.inventory };
                    for (const it of Object.keys(b.input) as ItemType[]) inventory[it] = (inventory[it] ?? 0) + (b.input[it] ?? 0);
                    for (const it of Object.keys(b.output) as ItemType[]) inventory[it] = (inventory[it] ?? 0) + (b.output[it] ?? 0);
                    for (const sl of slotsOf(b)) if (sl.item && sl.n > 0) inventory[sl.item] = (inventory[sl.item] ?? 0) + sl.n;
                    for (const bo of b.boosts) if (bo) inventory[bo] = (inventory[bo] ?? 0) + 1;
                    const es = b.extraSpent ?? {};
                    if (es.frame) inventory.frame = (inventory.frame ?? 0) + Math.ceil(es.frame * DEMOLISH_REFUND);
                    if (es.glue) inventory.glue = (inventory.glue ?? 0) + Math.ceil(es.glue * DEMOLISH_REFUND);
                    if (es.tools) inventory.tools = (inventory.tools ?? 0) + Math.ceil(es.tools * DEMOLISH_REFUND);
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
                if (hp > 0) {
                    set({ nodes: s.nodes.map((n) => (n.id === id ? { ...n, hp } : n)) });
                    return { destroyed: false, drops: [], type: node.type };
                }
                const now = Date.now();
                const bon = computeBonuses(s.buildings, s.techs, s.skills, now);
                const drops = makeDrops(node, now, bon.dropBonus);
                const room = Math.max(0, DROP_CAP - s.drops.length);
                const kept = drops.slice(0, room);
                const lv = levelUps(s.xp + 3 * bon.xp, s.level, s.skillPoints);
                set({
                    nodes: s.nodes.filter((n) => n.id !== id), drops: [...s.drops, ...kept],
                    stats: { ...s.stats, broken: s.stats.broken + 1 },
                    xp: lv.xp, level: lv.level, skillPoints: lv.points,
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
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const lv = levelUps(s.xp + here.length * bon.xp, s.level, s.skillPoints);
                set({
                    drops: s.drops.filter((d) => !ids.has(d.id)), inventory,
                    stats: { ...s.stats, picked: s.stats.picked + here.length },
                    xp: lv.xp, level: lv.level, skillPoints: lv.points,
                });
                return here;
            },

            dropBack: (item, n, x, y) => {
                const s = get();
                const now = Date.now();
                const made: Drop[] = [];
                for (let i = 0; i < n && s.drops.length + made.length < DROP_CAP; i++) {
                    const a = ((Math.PI * 2 * i) / Math.max(1, n)) + Math.random() * 0.7;
                    made.push({
                        id: 'back' + now.toString(36) + (dropSeq++).toString(36),
                        type: item, x, y,
                        ox: Math.cos(a) * (5 + Math.random() * 6), oy: Math.sin(a) * (5 + Math.random() * 6),
                        expiresAt: now + DROP_TTL,
                    });
                }
                if (made.length > 0) set({ drops: [...s.drops, ...made] });
                return made;
            },

            addStock: (item, n) => set((s) => ({ inventory: { ...s.inventory, [item]: (s.inventory[item] ?? 0) + n } })),

            takeOutput: (id, cap) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return null;
                const item = (Object.keys(b.output) as ItemType[]).find((k) => (b.output[k] ?? 0) > 0);
                if (!item) return null;
                const n = Math.min(cap, b.output[item] ?? 0);
                set({ buildings: s.buildings.map((x) => (x.id === id ? { ...x, output: { ...x.output, [item]: (x.output[item] ?? 0) - n } } : x)) });
                return { item, n };
            },

            takeStored: (id, cap, prefer) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || !isStorage(b.type)) return null;
                const took = storeTake(slotsOf(b), cap, prefer);
                if (!took) return null;
                set({ buildings: s.buildings.map((x) => (x.id === id ? { ...x, slots: took.slots } : x)) });
                return { item: took.item, n: took.n };
            },

            depositBuilding: (id, item, n) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b) return 0;
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                if (isStorage(b.type)) {
                    const res = storeAdd(slotsOf(b), item, n, bon.slotCap);
                    if (res.accepted <= 0) return 0;
                    set({
                        buildings: s.buildings.map((x) => (x.id === id ? { ...x, slots: res.slots } : x)),
                        stats: { ...s.stats, delivered: s.stats.delivered + res.accepted, stored: s.stats.stored + res.accepted },
                    });
                    return res.accepted;
                }
                const accept = Math.min(n, BUFFER_CAP - (b.input[item] ?? 0));
                if (accept <= 0) return 0;
                set({
                    buildings: s.buildings.map((x) => (x.id === id ? { ...x, input: { ...x.input, [item]: (x.input[item] ?? 0) + accept } } : x)),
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
                    const want = Math.min(BUFFER_CAP - (input[k] ?? 0), (r.in[k] ?? 0) * 4, inventory[k] ?? 0);
                    if (want > 0) { inventory[k] -= want; input[k] = (input[k] ?? 0) + want; moved += want; }
                }
                if (moved === 0) return 0;
                set({ inventory, buildings: s.buildings.map((x) => (x.id === id ? { ...x, input } : x)) });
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
                set({ inventory, buildings: s.buildings.map((x) => (x.id === id ? { ...x, output: {} } : x)) });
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
                    inventory[cur.item] += cur.n;
                    cur.n = 0; cur.item = null; cur.filter = filter;
                    set({ inventory, buildings: s.buildings.map((x) => (x.id === id ? { ...x, slots } : x)) });
                    return true;
                }
                cur.filter = filter;
                set({ buildings: s.buildings.map((x) => (x.id === id ? { ...x, slots } : x)) });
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
                inventory[cur.item] += n;
                cur.n = 0; cur.item = null;
                set({ inventory, buildings: s.buildings.map((x) => (x.id === id ? { ...x, slots } : x)) });
                return n;
            },

            stockToSlot: (id, slot) => {
                const s = get();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || !isStorage(b.type)) return 0;
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const slots = slotsOf(b).map((x) => ({ ...x }));
                const cur = slots[slot];
                if (!cur) return 0;
                const inventory = { ...s.inventory };
                let item: ItemType | null = cur.filter ?? cur.item;
                if (!item) item = (Object.keys(inventory) as ItemType[]).find((it) => inventory[it] > 0 && slotRoom(cur, it, bon.slotCap) > 0) ?? null;
                if (!item) return 0;
                const n = Math.min(slotRoom(cur, item, bon.slotCap), inventory[item] ?? 0);
                if (n <= 0) return 0;
                inventory[item] -= n;
                cur.item = item; cur.n += n;
                set({ inventory, buildings: s.buildings.map((x) => (x.id === id ? { ...x, slots } : x)), stats: { ...s.stats, stored: s.stats.stored + n } });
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
                if (boost) {
                    if ((inventory[boost] ?? 0) <= 0) return false;
                    inventory[boost] -= 1;
                }
                boosts[slot] = boost;
                set({ inventory, buildings: s.buildings.map((x) => (x.id === id ? { ...x, boosts } : x)) });
                return true;
            },

            placeBuilding: (type, x, y) => {
                const s = get();
                const cfg = BUILDINGS[type];
                if (!cfg) return false;
                if (cfg.unlockLevel && s.level < cfg.unlockLevel) return false;
                const need = buildingTech(type);
                if (need && !s.techs.includes(need)) return false;
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const price = Math.round(cfg.price * (1 - bon.buildDiscount));
                if (s.money < price) return false;
                const cells = footprint(type, x, y);
                if (cells.some((c) => c.x === TERMINAL_CELL.x && c.y === TERMINAL_CELL.y)) return false;
                if (s.nodes.some((n) => cells.some((c) => c.x === n.x && c.y === n.y))) return false;
                if (cells.some((c) => s.belts[key(c)] || s.splitters[key(c)])) return false;

                const extra = getExtraCost(type);
                if (!hasExtra(s.inventory, s.buildings, extra)) return false;

                const inventory = { ...s.inventory };
                const buildings = s.buildings.map((b) => ({ ...b, slots: b.slots ? b.slots.map((sl) => ({ ...sl })) : undefined }));
                const { taken, ok } = takeExtra(inventory, buildings, extra);
                if (!ok) return false;

                const spent: Partial<Record<'frame' | 'glue' | 'tools', number>> = {};
                if (taken.frame) spent.frame = taken.frame;
                if (taken.glue) spent.glue = taken.glue;
                if (taken.tools) spent.tools = taken.tools;

                const f = FUEL_GENERATORS[type];
                const b: Building = {
                    id: 'b' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
                    type, x, y, startedAt: Date.now(), buildMs: cfg.buildMs,
                    builtNotified: false, cycleStartedAt: null, input: {}, output: {},
                    boosts: Array.from({ length: BOOST_SLOTS }, () => null),
                    slots: isStorage(type) ? emptySlots(type) : undefined,
                    extraSpent: Object.keys(spent).length ? spent : undefined,
                    nextFuelConsumeAt: f ? Date.now() : null,
                };
                set({ money: s.money - price, inventory, buildings: [...buildings, b], tool: null });
                return true;
            },

            rushBuilding: (id) => {
                const s = get();
                const now = Date.now();
                const b = s.buildings.find((x) => x.id === id);
                if (!b || now >= b.startedAt + b.buildMs) return false;
                const cost = rushCost(b, now);
                if (s.money < cost) return false;
                set({ money: s.money - cost, buildings: s.buildings.map((x) => (x.id === id ? { ...x, startedAt: now - x.buildMs } : x)) });
                return true;
            },

            buyRobot: (kind) => {
                const s = get();
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const count = s.robots.filter((r) => r.kind === kind).length;
                if (count >= ROBOTS[kind].max + bon.robotMax) return false;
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
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const lv = levelUps(s.xp + q.xp * bon.xp, s.level, s.skillPoints);
                const nextIndex = s.questIndex + 1;
                set({
                    money: s.money + Math.round(q.money * bon.questReward),
                    xp: lv.xp, level: lv.level, skillPoints: lv.points, questIndex: nextIndex,
                    victorySeen: nextIndex >= QUESTS.length ? false : s.victorySeen,
                });
                return true;
            },

            setMarketOpen: (v) => set({ marketOpen: v }),
            requestMarket: () => set((s) => ({ marketRequest: s.marketRequest + 1 })),
            setInside: (id) => set({ insideId: id }),
            setFlowCell: (k) => set({ flowCell: k }),

            sell: (item, n) => {
                const s = get();
                n = Math.min(n, s.inventory[item] ?? 0);
                if (n <= 0) return 0;
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const revenue = Math.round(unitPrice(s.market[item] ?? 1, item) * n * (1 + (s.level - 1) * 0.05) * bon.sell);
                const lv = levelUps(s.xp + n * bon.xp, s.level, s.skillPoints);
                set({
                    money: s.money + revenue,
                    inventory: { ...s.inventory, [item]: (s.inventory[item] ?? 0) - n },
                    market: { ...s.market, [item]: clampMult((s.market[item] ?? 1) * Math.max(0.3, 1 - SELL_IMPACT * n)) },
                    stats: { ...s.stats, earned: s.stats.earned + revenue },
                    xp: lv.xp, level: lv.level, skillPoints: lv.points,
                });
                return revenue;
            },

            buy: (item, n) => {
                const s = get();
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const cost = buyUnitPrice(s.market[item] ?? 1, item, bon.spread) * n;
                if (s.money < cost || n <= 0) return false;
                set({
                    money: s.money - cost,
                    inventory: { ...s.inventory, [item]: (s.inventory[item] ?? 0) + n },
                    market: { ...s.market, [item]: clampMult((s.market[item] ?? 1) * (1 + 0.03 * n)) },
                });
                return true;
            },

            buyEnergy: () => {
                const s = get();
                const bon = computeBonuses(s.buildings, s.techs, s.skills, Date.now());
                const cap = batteryCap(s.buildings, { supplyMul: bon.supplyMul, drawMul: bon.drawMul, batteryBonus: bon.batteryBonus });
                if (s.money < ENERGY_PACK.price || s.energy >= cap) return false;
                set({ money: s.money - ENERGY_PACK.price, energy: Math.min(cap, s.energy + ENERGY_PACK.amount) });
                return true;
            },

            tick: (now) => {
                const s0 = get();
                const { patch, events } = economyTick(s0, now);
                if (patch) set(patch);

                const all: TickEvent[] = [...events];
                const cur = get();
                if (cur.research && now >= cur.research.startedAt + cur.research.ms) {
                    const id = cur.research.id;
                    const bon = computeBonuses(cur.buildings, cur.techs, cur.skills, now);
                    const bonusPoints = cur.skills.innovation ?? 0;
                    const lv = levelUps(cur.xp + 120 * bon.xp, cur.level, cur.skillPoints + bonusPoints);
                    set({ techs: [...cur.techs, id], research: null, xp: lv.xp, level: lv.level, skillPoints: lv.points });
                    all.push({ kind: 'researched', id });
                    all.push(...lv.events);
                }

                let any = false;
                const s1 = get();
                const produced = { ...s1.stats.produced };
                let gained = 0;
                for (const e of all) {
                    if (e.kind === 'produced') { produced[e.item] = (produced[e.item] ?? 0) + e.count; any = true; }
                    if (e.kind === 'levelup') gained += SKILL_POINT_PER_LEVEL;
                }
                const s2 = get();
                const next: Partial<GameState> = {};
                if (any) next.stats = { ...s2.stats, produced };
                if (gained > 0) next.skillPoints = s2.skillPoints + gained;
                if (any || gained > 0) set(next);
                return all;
            },

            cloudSave: async (userId) => {
                set({ cloudBusy: true, cloudMsg: '' });
                try {
                    const { saveGame } = await import('../services/storage');
                    await saveGame(userId, 'main');
                    set({ cloudBusy: false, cloudMsg: 'Сохранено в облако' });
                    return true;
                } catch (e: unknown) {
                    set({ cloudBusy: false, cloudMsg: 'Ошибка: ' + (e instanceof Error ? e.message : String(e)) });
                    return false;
                }
            },

            cloudLoad: async (userId) => {
                set({ cloudBusy: true, cloudMsg: '' });
                try {
                    const { loadGame } = await import('../services/storage');
                    const ok = await loadGame(userId, 'main');
                    set({ cloudBusy: false, cloudMsg: ok ? 'Загружено из облака' : 'Облачный сейв не найден' });
                    return ok;
                } catch (e: unknown) {
                    set({ cloudBusy: false, cloudMsg: 'Ошибка: ' + (e instanceof Error ? e.message : String(e)) });
                    return false;
                }
            },

            dismissTutorial: () => set({ tutorialSeen: true }),
            setVictorySeen: () => set({ victorySeen: true }),
            toggleMute: () => set((s) => ({ muted: !s.muted })),
            toggleSpeed: () => set((s) => ({ speed: s.speed === 1 ? 2 : 1 })),
            reset: () => set((s) => ({ ...fresh(), worldKey: s.worldKey + 1 })),
        }),
        {
            name: 'fabrika-save-v3',
            version: 11,
            migrate: (persisted) => normalizePersisted(persisted as Partial<GameState>) as GameState,
            partialize: (s) => ({
                money: s.money, inventory: s.inventory, buildings: s.buildings, belts: s.belts,
                splitters: s.splitters, tunnels: s.tunnels, beltPhase: s.beltPhase, beltDir: s.beltDir,
                islandRadius: s.islandRadius, skills: s.skills, skillPoints: s.skillPoints,
                techs: s.techs, research: s.research, lastIncomeAt: s.lastIncomeAt, lastUpkeepAt: s.lastUpkeepAt,
                nodes: s.nodes, drops: s.drops, robots: s.robots, playerCell: s.playerCell,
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
export function isTerminalCell(x: number, y: number): boolean {
    return x === TERMINAL_CELL.x && y === TERMINAL_CELL.y;
}
export { SLOT_CAP };