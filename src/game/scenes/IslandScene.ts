import Phaser from 'phaser';
import type { Building, BuildingType, Coord, Dir, Drop, ItemType, ResourceType, ResourceNode, Robot, RobotKind } from '../types';
import {
    TILE_SIZE, MOVE_SPEED, HIT_MS, PICK_RADIUS, RESOURCES, ITEMS, BUILDINGS, RECIPES,
    TERMINAL_CELL, ROBOTS, BUFFER_CAP, BELT, SPLITTER, DEMOLISH_REFUND,
} from '../config';
import { isOnIsland, islandHalfWidth, key, unkey, toPixel, fromPixel, DIR_VEC, dirBetween } from '../grid';
import { findPath } from '../pathfinding';
import { footprint, isBuilt, placementIssue } from '../buildings';
import { has, rushCost, speedOf, energyCost, outputFull } from '../economy';
import { isStorage, slotsOf, storedSum, storedCap, storeAccepts } from '../storage';
import { flowTarget, splitterOuts } from '../flowNetwork';
import type { FlowWork } from '../flowNetwork';
import { playerDamage, playerSpeedMul, robotSpeedMul, haulerCarry } from '../skills';
import { techEffects, TECH_BY_ID } from '../techs';
import { useGameStore, buildingAt, isTerminalCell } from '../../state/store';
import { sfx, unlockAudio } from '../sound';

interface BuildingSprite {
    root: Phaser.GameObjects.Container;
    bar: Phaser.GameObjects.Graphics;
    status: Phaser.GameObjects.Text;
    done: boolean;
    cx: number;
    cy: number;
}

interface NodeSprite { root: Phaser.GameObjects.Container; hp: Phaser.GameObjects.Graphics; }

type DeliverTarget =
    | { kind: 'consumer'; id: string }
    | { kind: 'storage'; id: string }
    | { kind: 'terminal' };

interface BotClaim { kind: 'node' | 'drop' | 'bld'; id: string }

interface Bot {
    id: string;
    kind: RobotKind;
    root: Phaser.GameObjects.Container;
    carry: Phaser.GameObjects.Text;
    cell: Coord;
    path: Coord[];
    carrying: { item: ItemType; n: number } | null;
    claim: BotClaim | null;
    wantItem: ItemType | null;
    idleUntil: number;
}

const DIRS: Coord[] = [{ x: 0, y: 1 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

export class IslandScene extends Phaser.Scene {
    private player!: Phaser.GameObjects.Container;
    private tool!: Phaser.GameObjects.Text;
    private playerCell: Coord = { x: 0, y: 0 };
    private path: Coord[] = [];
    private busy = false;
    private blocked = new Set<string>();
    private nodeSprites = new Map<string, NodeSprite>();
    private dropSprites = new Map<string, Phaser.GameObjects.Container>();
    private flowItems = new Map<string, Phaser.GameObjects.Text>();
    private islandGfx!: Phaser.GameObjects.Graphics;
    private pathGfx!: Phaser.GameObjects.Graphics;
    private beltGfx!: Phaser.GameObjects.Graphics;
    private ghost!: Phaser.GameObjects.Graphics;
    private ghostLabel!: Phaser.GameObjects.Text;
    private pending: (() => void) | null = null;
    private attackId: string | null = null;
    private buildingSprites = new Map<string, BuildingSprite>();
    private bots = new Map<string, Bot>();
    private unsub: (() => void) | null = null;
    private aim = 0;
    private painting = false;
    private lastPaint: Coord | null = null;
    private hoverCell: Coord = { x: 0, y: 0 };

    // Резервирование целей, чтобы роботы не сбивались в стаю за одной целью
    private claimNode = new Set<string>();
    private claimDrop = new Set<string>();
    private claimBld = new Set<string>();

    constructor() { super('IslandScene'); }

    private get radius(): number { return useGameStore.getState().islandRadius; }

    create() {
        const st = useGameStore.getState();
        this.blocked = new Set();
        this.nodeSprites = new Map();
        this.dropSprites = new Map();
        this.flowItems = new Map();
        this.buildingSprites = new Map();
        this.bots = new Map();
        this.claimNode.clear();
        this.claimDrop.clear();
        this.claimBld.clear();
        this.path = [];
        this.busy = false;
        this.pending = null;
        this.attackId = null;
        this.painting = false;
        this.lastPaint = null;
        this.playerCell = { ...st.playerCell };

        const spark = this.make.graphics({ x: 0, y: 0 }, false);
        spark.fillStyle(0xffffff, 1);
        spark.fillCircle(4, 4, 4);
        spark.generateTexture('spark', 8, 8);
        spark.destroy();

        this.islandGfx = this.add.graphics().setDepth(0);
        this.drawIsland();
        this.beltGfx = this.add.graphics().setDepth(1);
        this.pathGfx = this.add.graphics().setDepth(2);
        this.ghost = this.add.graphics().setDepth(20);
        this.ghostLabel = this.add.text(0, 0, '', {
            fontSize: '11px', fontStyle: 'bold', color: '#7ef0b2', stroke: '#04101f', strokeThickness: 4,
        }).setOrigin(0.5, 1).setDepth(31).setVisible(false);

        for (const b of st.buildings) this.addBuildingSprite(b);
        this.rebuildBlocked();
        for (const n of st.nodes) this.addNodeSprite(n, false);
        for (const d of st.drops) this.addDropSprite(d);
        this.spawnTerminal();

        const start = toPixel(this.playerCell);
        this.player = this.add.container(start.x, start.y).setDepth(12);
        const shadow = this.add.ellipse(0, 6, 18, 8, 0x000000, 0.3);
        const body = this.add.circle(0, 0, 9, 0xff6b6b).setStrokeStyle(2, 0xffffff);
        const needle = this.add.triangle(11, 0, 0, -4, 0, 4, 8, 0, 0xffd700);
        this.tool = this.add.text(0, -17, '🖱️', { fontSize: '11px' }).setOrigin(0.5);
        this.player.add([shadow, body, needle, this.tool]);

        this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
        this.cameras.main.setZoom(0.75);
        this.input.mouse?.disableContextMenu();

        this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
            const z = this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.1);
            this.cameras.main.setZoom(Phaser.Math.Clamp(z, 0.14, 2.6));
        });

        this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
            const w = this.cameras.main.getWorldPoint(p.x, p.y);
            this.aim = Math.atan2(w.y - this.player.y, w.x - this.player.x);
            const cell = fromPixel(w.x, w.y);
            this.hoverCell = cell;
            const s = useGameStore.getState();
            if (!s.tool) { this.clearGhost(); return; }
            this.drawGhost(cell);
            if (this.painting && s.tool.kind === 'belt') this.paintTo(cell);
        });

        this.input.on('pointerup', () => { this.painting = false; this.lastPaint = null; });

        this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
            unlockAudio();
            const state = useGameStore.getState();
            const w = this.cameras.main.getWorldPoint(p.x, p.y);
            const cell = fromPixel(w.x, w.y);
            const k = key(cell);
            const onTerminal = isTerminalCell(cell.x, cell.y);

            if (state.tool) {
                if (p.rightButtonDown()) { state.setTool(null); this.clearGhost(); this.painting = false; return; }
                if (state.tool.kind === 'build') { this.tryPlace(state.tool.type, cell); return; }
                if (onTerminal && (state.tool.kind === 'belt' || state.tool.kind === 'splitter')) { this.connectTerminal(); return; }
                if (state.tool.kind === 'belt') { this.painting = true; this.lastPaint = cell; this.paintTo(cell); return; }
                if (state.tool.kind === 'splitter') { this.placeSplitter(cell); return; }
                this.demolish(cell);
                return;
            }
            if (onTerminal) { this.goToTerminal(); return; }

            const node = state.nodes.find((n) => n.x === cell.x && n.y === cell.y);
            if (node && (p.rightButtonDown() || state.mode === 'break')) { this.attack(node); return; }

            if (!p.rightButtonDown()) {
                if (state.splitters[k] || state.belts[k]) { state.setFlowCell(k); sfx.open(); return; }
                const b = buildingAt(state.buildings, cell.x, cell.y);
                if (b) { this.enterBuilding(b); return; }
            }
            if (this.busy) this.cancel();
            this.walkTo(cell, null);
        });

        this.input.keyboard?.on('keydown-ESC', () => {
            const s = useGameStore.getState();
            if (s.tool) { s.setTool(null); this.clearGhost(); this.painting = false; }
            this.cancel();
        });
        this.input.keyboard?.on('keydown-Q', () => useGameStore.getState().setMode('move'));
        this.input.keyboard?.on('keydown-E', () => useGameStore.getState().setMode('break'));
        this.input.keyboard?.on('keydown-R', () => this.goToTerminal());
        this.input.keyboard?.on('keydown-C', () => { const s = useGameStore.getState(); s.setTechOpen(!s.techOpen); sfx.open(); });
        this.input.keyboard?.on('keydown-F', () => { useGameStore.getState().rotateBelt(); sfx.rotate(); this.drawGhost(this.hoverCell); });
        this.input.keyboard?.on('keydown-B', () => {
            const s = useGameStore.getState();
            s.setTool(s.tool?.kind === 'belt' ? null : { kind: 'belt' });
            this.clearGhost();
        });
        this.input.keyboard?.on('keydown-T', () => {
            const s = useGameStore.getState();
            s.setTool(s.tool?.kind === 'splitter' ? null : { kind: 'splitter' });
            this.clearGhost();
        });
        this.input.keyboard?.on('keydown-X', () => {
            const s = useGameStore.getState();
            s.setTool(s.tool?.kind === 'demolish' ? null : { kind: 'demolish' });
            this.clearGhost();
        });

        this.unsub = useGameStore.subscribe((s, prev) => {
            if (s.tool !== prev.tool) { this.clearGhost(); this.painting = false; }
            if (s.marketRequest !== prev.marketRequest) this.goToTerminal();
            if (s.worldKey !== prev.worldKey) { this.scene.restart(); return; }

            if (s.islandRadius !== prev.islandRadius) {
                this.drawIsland();
                this.cameras.main.flash(240, 126, 240, 178);
                this.cameras.main.shake(220, 0.003);
                const p = toPixel(this.playerCell);
                this.floatText(p.x, p.y - 36, '🗺 ОСТРОВ РАСШИРЕН · радиус ' + s.islandRadius, '#7ef0b2', 15);
                this.burst(p.x, p.y, 0x7ef0b2, 26);
                const ring = this.add.circle(p.x, p.y, 20).setStrokeStyle(3, 0x7ef0b2, 0.9).setDepth(26);
                this.tweens.add({ targets: ring, scale: 26, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
                sfx.level();
            }

            if (s.nodes.length > prev.nodes.length) {
                for (const n of s.nodes) if (!this.nodeSprites.has(n.id)) this.addNodeSprite(n, true);
                this.rebuildBlocked();
            }

            if (s.buildings.length > prev.buildings.length) {
                for (const b of s.buildings) if (!this.buildingSprites.has(b.id)) this.addBuildingSprite(b);
                this.rebuildBlocked();
            }

            if (s.buildings.length < prev.buildings.length) {
                this.buildingSprites.forEach((sp, id) => {
                    if (!s.buildings.some((b) => b.id === id)) {
                        sp.root.destroy();
                        this.buildingSprites.delete(id);
                    }
                });
                this.rebuildBlocked();
            }
            if (s.drops.length > prev.drops.length) {
                for (const d of s.drops) if (!this.dropSprites.has(d.id)) this.addDropSprite(d);
            }
        });
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.unsub?.(); this.unsub = null; });
    }

    update() {
        const now = Date.now();
        const st = useGameStore.getState();
        const events = st.tick(now);
        const eff = techEffects(st.techs);

        this.player.setRotation(this.aim);
        this.tool.setRotation(-this.aim);
        this.tool.setText(st.mode === 'break' ? '⛏️' : '🖱️');

        this.syncBots(st.robots);
        this.collectUnderPlayer();
        this.drawFlow(now, eff.beltSpeed);

        let spawnSound = false;
        for (const ev of events) {
            if (ev.kind === 'built') {
                const s = this.buildingSprites.get(ev.buildingId);
                if (s) {
                    s.done = true;
                    s.root.setAlpha(1);
                    this.burst(s.cx, s.cy, 0xffd700, 14);
                    this.floatText(s.cx, s.cy - 20, '✔ построено', '#ffd700');
                }
                sfx.built();
            } else if (ev.kind === 'produced') {
                const s = this.buildingSprites.get(ev.buildingId);
                const it = ITEMS[ev.item];
                if (s) {
                    this.burst(s.cx, s.cy, it.color, 10);
                    this.floatText(s.cx, s.cy - 18, '+' + ev.count + ' ' + it.icon, '#7ef0b2');
                }
                sfx.produce();
            } else if (ev.kind === 'exported') {
                const p = toPixel(TERMINAL_CELL);
                this.burst(p.x, p.y, 0x7ef0b2, 8);
                this.floatText(p.x, p.y - 26, '📡 +' + ev.count + ' ' + ITEMS[ev.item].icon, '#7ef0b2', 11);
                sfx.export();
            } else if (ev.kind === 'stored') {
                sfx.deposit();
            } else if (ev.kind === 'researched') {
                const t = TECH_BY_ID[ev.id];
                this.cameras.main.flash(260, 183, 148, 244);
                this.cameras.main.shake(240, 0.0032);
                const p = toPixel(this.playerCell);
                this.floatText(p.x, p.y - 40, t.icon + ' ИЗУЧЕНО: ' + t.name.toUpperCase(), '#b794f4', 16);
                this.burst(p.x, p.y, 0xb794f4, 30);
                const ring = this.add.circle(p.x, p.y, 18).setStrokeStyle(3, 0xb794f4, 0.9).setDepth(26);
                this.tweens.add({ targets: ring, scale: 22, alpha: 0, duration: 1200, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
                sfx.level();
            } else if (ev.kind === 'spawned') {
                this.addNodeSprite(ev.node, true);
                this.rebuildBlocked();
                spawnSound = true;
            } else if (ev.kind === 'expired') {
                for (const id of ev.dropIds) {
                    const d = this.dropSprites.get(id);
                    if (d) {
                        this.tweens.add({ targets: d, alpha: 0, scale: 0, duration: 260, onComplete: () => d.destroy() });
                        this.dropSprites.delete(id);
                    }
                }
            } else if (ev.kind === 'levelup') {
                this.cameras.main.flash(180, 255, 215, 80);
                this.floatText(this.player.x, this.player.y - 28, '⭐ УРОВЕНЬ ' + ev.level + ' · +1 очко навыка', '#ffd700', 15);
                this.burst(this.player.x, this.player.y, 0xffd700, 18);
                sfx.level();
            }
        }
        if (spawnSound) sfx.spawn();

        this.nodeSprites.forEach((ns, id) => {
            const n = st.nodes.find((x) => x.id === id);
            if (n) this.drawNodeHp(ns, n);
        });

        for (const d of st.drops) {
            const s = this.dropSprites.get(d.id);
            if (!s) continue;
            const left = d.expiresAt - now;
            s.setAlpha(left < 20000 ? 0.35 + 0.65 * Math.abs(Math.sin(now / 220)) : 1);
        }

        for (const b of st.buildings) {
            const s = this.buildingSprites.get(b.id);
            if (!s) continue;
            const recipe = RECIPES[b.type];
            if (!s.done) {
                const t = Math.min(1, (now - b.startedAt) / b.buildMs);
                this.drawBar(s, b, t, 0xffd700);
                s.status.setText('⚡' + rushCost(b, now)).setVisible(true);
                if (t >= 1) { s.done = true; s.root.setAlpha(1); }
                continue;
            }
            if (isStorage(b.type)) {
                const sum = storedSum(b);
                const cap = storedCap(b);
                this.drawBar(s, b, cap > 0 ? sum / cap : 0, 0x4fd1c5);
                s.status.setText(sum > 0 ? '📦' + sum : '').setVisible(sum > 0);
                continue;
            }
            if (b.cycleStartedAt !== null && recipe) {
                const t = Math.min(1, (now - b.cycleStartedAt) / (recipe.ms / (speedOf(b) * eff.prodSpeed)));
                this.drawBar(s, b, t, 0x63b3ed);
                s.status.setVisible(false);
            } else {
                s.bar.clear();
                const idle = recipe ? (!has(b.input, recipe.in) || st.energy < energyCost(b, recipe) || outputFull(b, recipe)) : false;
                s.status.setText('❗').setVisible(idle);
            }
        }
    }

    // ---------- конвейеры и тройники ----------

    private drawFlow(now: number, beltSpeed: number) {
        const st = useGameStore.getState();
        const g = this.beltGfx;
        g.clear();
        const phase = (now % 700) / 700;
        const half = TILE_SIZE / 2;
        const work: FlowWork = { buildings: st.buildings, belts: st.belts, splitters: st.splitters, inventory: st.inventory };

        const chevron = (p: Coord, v: Coord, jam: boolean, alpha: number) => {
            const px = -v.y;
            const py = v.x;
            g.fillStyle(jam ? 0xff8a8a : 0x4fd1c5, alpha);
            for (let i = 0; i < 2; i++) {
                const t = ((phase + i * 0.5) % 1) - 0.5;
                const ax = p.x + v.x * t * TILE_SIZE;
                const ay = p.y + v.y * t * TILE_SIZE;
                g.fillTriangle(
                    ax + v.x * 3.5, ay + v.y * 3.5,
                    ax + px * 3.5 - v.x * 2, ay + py * 3.5 - v.y * 2,
                    ax - px * 3.5 - v.x * 2, ay - py * 3.5 - v.y * 2,
                );
            }
        };

        for (const k of Object.keys(st.belts)) {
            const b = st.belts[k];
            const p = toPixel(unkey(k));
            const v = DIR_VEC[b.dir];
            const jam = b.item !== null && b.stuck >= 2;
            const tint = b.filter ? ITEMS[b.filter].color : 0x33507a;
            g.fillStyle(jam ? 0x4a1f24 : 0x18243c, 0.96);
            g.fillRect(p.x - half + 1, p.y - half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            g.lineStyle(1, b.filter ? tint : (jam ? 0xff5a5a : 0x33507a), 0.95);
            g.strokeRect(p.x - half + 1, p.y - half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            chevron(p, v, jam, jam ? 0.8 : 0.55);
            if (b.filter) {
                g.fillStyle(tint, 1);
                g.fillCircle(p.x - half + 4, p.y - half + 4, 2.6);
            }
        }

        for (const k of Object.keys(st.splitters)) {
            const sp = st.splitters[k];
            const p = toPixel(unkey(k));
            const jam = sp.item !== null && sp.stuck >= 2;
            g.fillStyle(jam ? 0x4a1f24 : 0x1b2a44, 0.98);
            g.fillRect(p.x - half + 1, p.y - half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            g.lineStyle(2, jam ? 0xff5a5a : 0x9fd8ff, 0.95);
            g.strokeRect(p.x - half + 1, p.y - half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            const inV = DIR_VEC[sp.dir];
            g.lineStyle(2, 0x5a6b82, 0.8);
            g.lineBetween(p.x - inV.x * half, p.y - inV.y * half, p.x, p.y);
            for (const o of splitterOuts(sp.dir)) {
                const v = DIR_VEC[o.dir];
                const f = sp.outFilters[o.turn];
                const col = f ? ITEMS[f].color : 0x4fd1c5;
                g.lineStyle(2, col, 0.95);
                g.lineBetween(p.x, p.y, p.x + v.x * half, p.y + v.y * half);
                g.fillStyle(col, 1);
                g.fillCircle(p.x + v.x * (half - 3), p.y + v.y * (half - 3), 2.2);
            }
            g.fillStyle(0x9fd8ff, 1);
            g.fillCircle(p.x, p.y, 3);
            if (sp.filter) {
                g.fillStyle(ITEMS[sp.filter].color, 1);
                g.fillCircle(p.x - half + 4, p.y - half + 4, 2.6);
            }
        }

        if (st.tool && (st.tool.kind === 'belt' || st.tool.kind === 'splitter')) {
            const pulse = 0.34 + 0.3 * Math.abs(Math.sin(now / 300));
            const tp = toPixel(TERMINAL_CELL);
            g.lineStyle(2, 0x7ef0b2, pulse);
            g.strokeRect(tp.x - half, tp.y - half, TILE_SIZE, TILE_SIZE);
            for (const d of DIRS) {
                const c: Coord = { x: TERMINAL_CELL.x + d.x, y: TERMINAL_CELL.y + d.y };
                const k = key(c);
                if (this.blocked.has(k)) continue;
                const p = toPixel(c);
                g.lineStyle(2, 0x7ef0b2, pulse);
                g.strokeRect(p.x - half + 2, p.y - half + 2, TILE_SIZE - 4, TILE_SIZE - 4);
                const dir = dirBetween(c, TERMINAL_CELL);
                if (!dir) continue;
                const v = DIR_VEC[dir];
                g.fillStyle(0x7ef0b2, Math.min(1, pulse + 0.25));
                g.fillTriangle(
                    p.x + v.x * 5, p.y + v.y * 5,
                    p.x - v.y * 4 - v.x * 2, p.y + v.x * 4 - v.y * 2,
                    p.x + v.y * 4 - v.x * 2, p.y - v.x * 4 - v.y * 2,
                );
            }
        }

        const live = new Set<string>();
        const prog = Math.min(1, (now - st.beltPhase) / (BELT.tickMs / beltSpeed));
        const cells = [...Object.keys(st.belts), ...Object.keys(st.splitters)];
        for (const k of cells) {
            const belt = st.belts[k];
            const split = st.splitters[k];
            const item = belt?.item ?? split?.item ?? null;
            if (!item) continue;
            live.add(k);
            let txt = this.flowItems.get(k);
            if (!txt) {
                txt = this.add.text(0, 0, ITEMS[item].icon, { fontSize: '11px', stroke: '#04101f', strokeThickness: 2 }).setOrigin(0.5).setDepth(8);
                this.flowItems.set(k, txt);
            }
            if (txt.text !== ITEMS[item].icon) txt.setText(ITEMS[item].icon);
            const p = toPixel(unkey(k));
            const to = flowTarget(work, k, now);
            let x = p.x;
            let y = p.y;
            if (to) {
                const tp = toPixel(to);
                x = p.x + (tp.x - p.x) * prog * 0.9;
                y = p.y + (tp.y - p.y) * prog * 0.9;
            }
            txt.setPosition(x, y);
            const stuck = belt?.stuck ?? split?.stuck ?? 0;
            txt.setAlpha(stuck >= 2 ? 0.6 + 0.4 * Math.abs(Math.sin(now / 200)) : 1);
        }
        this.flowItems.forEach((txt, k) => {
            if (!live.has(k)) {
                txt.destroy();
                this.flowItems.delete(k);
            }
        });
    }

    private connectTerminal() {
        const st = useGameStore.getState();
        const tp = toPixel(TERMINAL_CELL);
        let n = 0;
        for (const d of DIRS) {
            const c: Coord = { x: TERMINAL_CELL.x + d.x, y: TERMINAL_CELL.y + d.y };
            const k = key(c);
            const dir = dirBetween(c, TERMINAL_CELL);
            if (!dir) continue;
            if (useGameStore.getState().belts[k]) {
                if (st.placeBelt(c.x, c.y, dir)) n++;
            } else if (useGameStore.getState().splitters[k]) {
                st.setSplitterDir(k, dir);
                n++;
            }
        }
        if (n > 0) {
            this.floatText(tp.x, tp.y - 32, '📡 ' + n + ' выход(а) → рынок', '#7ef0b2', 12);
            this.burst(tp.x, tp.y, 0x7ef0b2, 14);
            this.cameras.main.shake(70, 0.0016);
            sfx.deposit();
        } else {
            this.floatText(tp.x, tp.y - 32, 'Проложи ленту к зелёной клетке у 📡', '#f6ad55', 11);
            sfx.error();
        }
    }

    private flowIssue(cell: Coord, kind: 'belt' | 'splitter'): string | null {
        const st = useGameStore.getState();
        if (st.level < BELT.unlockLevel) return 'нужен уровень ' + BELT.unlockLevel;
        if (isTerminalCell(cell.x, cell.y)) return null;
        if (!isOnIsland(cell.x, cell.y, this.radius)) return 'край острова';
        const k = key(cell);
        if (kind === 'splitter' && st.splitters[k]) return 'здесь уже тройник';
        if (kind === 'belt' && st.belts[k]) return null;
        if (this.blocked.has(k)) return 'занято зданием или ресурсом';
        if (st.playerCell.x === cell.x && st.playerCell.y === cell.y) return 'ты стоишь здесь';
        const price = kind === 'belt' ? BELT.price : SPLITTER.price;
        if (st.money < price) return 'мало монет · нужно ' + price + ' 💰';
        return null;
    }

    private paintTo(cell: Coord) {
        const st = useGameStore.getState();
        const prev = this.lastPaint;

        if (isTerminalCell(cell.x, cell.y)) {
            if (prev) {
                const dir = dirBetween(prev, TERMINAL_CELL);
                const pk = key(prev);
                if (dir) {
                    if (st.belts[pk]) st.placeBelt(prev.x, prev.y, dir);
                    else if (st.splitters[pk]) st.setSplitterDir(pk, dir);
                }
            }
            this.connectTerminal();
            this.lastPaint = cell;
            return;
        }

        if (!isOnIsland(cell.x, cell.y, this.radius)) return;
        let dir: Dir = st.beltDir;
        if (prev && (prev.x !== cell.x || prev.y !== cell.y)) {
            const d = dirBetween(prev, cell);
            if (!d) return;
            dir = d;
            const pk = key(prev);
            if (st.belts[pk] && st.belts[pk].dir !== dir) st.placeBelt(prev.x, prev.y, dir);
        }
        const k = key(cell);
        if (!st.belts[k] || st.belts[k].dir !== dir) {
            if (st.placeBelt(cell.x, cell.y, dir)) {
                sfx.belt();
                const p = toPixel(cell);
                this.burst(p.x, p.y, 0x4fd1c5, 3);
            }
        }
        this.lastPaint = cell;
    }

    private placeSplitter(cell: Coord) {
        const st = useGameStore.getState();
        if (st.placeSplitter(cell.x, cell.y)) {
            sfx.place();
            const p = toPixel(cell);
            this.burst(p.x, p.y, 0x9fd8ff, 10);
            this.cameras.main.shake(60, 0.0015);
            this.drawGhost(cell);
            return;
        }
        const issue = this.flowIssue(cell, 'splitter');
        const p = toPixel(cell);
        this.floatText(p.x, p.y - 18, '⛔ ' + (issue ?? 'здесь нельзя'), '#ff8a8a', 11);
        sfx.error();
    }

    private demolish(cell: Coord) {
        const st = useGameStore.getState();
        const res = st.demolishAt(cell.x, cell.y);
        const p = toPixel(cell);
        if (!res) {
            this.floatText(p.x, p.y - 16, 'нечего сносить', '#f6ad55', 11);
            sfx.error();
            return;
        }
        this.burst(p.x, p.y, res.kind === 'building' ? 0xff8a8a : 0x4fd1c5, 12);
        this.floatText(p.x, p.y - 16, '🗑 +' + res.refund + ' 💰 · груз сохранён', '#ffd700', 11);
        this.rebuildBlocked();
        this.drawGhost(cell);
        sfx.remove();
    }

    // ---------- мир ----------

    private drawIsland() {
        const radius = this.radius;
        const g = this.islandGfx;
        g.clear();
        const halfWidth = islandHalfWidth(radius);
        for (let x = -halfWidth; x <= halfWidth; x++) {
            for (let y = -radius; y <= radius; y++) {
                if (!isOnIsland(x, y, radius)) continue;
                const p = toPixel({ x, y });
                const center = x === 0 && y === 0;
                const d = Math.sqrt(x * x + y * y) / radius;
                const fresh = d > 0.82;
                g.fillStyle(center ? 0x48bb78 : (fresh ? 0x46604f : 0x3f4d63), center ? 0.95 : 0.58 - d * 0.16);
                g.fillRect(p.x - TILE_SIZE / 2, p.y - TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
                g.lineStyle(1, 0x243044, 0.85);
                g.strokeRect(p.x - TILE_SIZE / 2, p.y - TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
            }
        }
    }

    private rebuildBlocked() {
        const st = useGameStore.getState();
        this.blocked = new Set<string>();
        this.blocked.add(key(TERMINAL_CELL));
        for (const b of st.buildings) for (const c of footprint(b.type, b.x, b.y)) this.blocked.add(key(c));
        for (const n of st.nodes) this.blocked.add(key(n));
    }

    private addNodeSprite(node: ResourceNode, pop: boolean) {
        if (this.nodeSprites.has(node.id)) return;
        const p = toPixel(node);
        const cfg = ITEMS[node.type];
        const root = this.add.container(p.x, p.y).setDepth(4);
        const bg = this.add.rectangle(0, 0, TILE_SIZE - 3, TILE_SIZE - 3, cfg.color, 0.92).setStrokeStyle(2, 0x0d1422, 0.7);
        const icon = this.add.text(0, -1, cfg.icon, { fontSize: '14px' }).setOrigin(0.5);
        const hp = this.add.graphics();
        root.add([bg, icon, hp]);
        const ns: NodeSprite = { root, hp };
        this.nodeSprites.set(node.id, ns);
        this.drawNodeHp(ns, node);
        if (pop) {
            root.setScale(0);
            this.tweens.add({ targets: root, scale: 1, duration: 320, ease: 'Back.easeOut' });
            this.burst(p.x, p.y, cfg.color, 6);
        }
    }

    private drawNodeHp(ns: NodeSprite, node: ResourceNode) {
        const w = TILE_SIZE - 8;
        ns.hp.clear();
        if (node.hp >= node.maxHp) return;
        ns.hp.fillStyle(0x000000, 0.6);
        ns.hp.fillRect(-w / 2, TILE_SIZE / 2 - 5, w, 3);
        ns.hp.fillStyle(0xff8a8a, 1);
        ns.hp.fillRect(-w / 2, TILE_SIZE / 2 - 5, w * Math.max(0, node.hp / node.maxHp), 3);
    }

    private removeNodeSprite(id: string) {
        const ns = this.nodeSprites.get(id);
        if (!ns) return;
        this.nodeSprites.delete(id);
        this.tweens.add({ targets: ns.root, scale: 1.4, alpha: 0, duration: 180, onComplete: () => ns.root.destroy() });
    }

    private addDropSprite(drop: Drop) {
        if (this.dropSprites.has(drop.id)) return;
        const p = toPixel(drop);
        const cfg = ITEMS[drop.type];
        const root = this.add.container(p.x + drop.ox, p.y + drop.oy).setDepth(6);
        const glow = this.add.circle(0, 0, 7, cfg.color, 0.35);
        const icon = this.add.text(0, 0, cfg.icon, { fontSize: '10px' }).setOrigin(0.5);
        root.add([glow, icon]);
        this.dropSprites.set(drop.id, root);
        root.setScale(0);
        this.tweens.add({ targets: root, scale: 1, duration: 240, ease: 'Back.easeOut' });
        this.tweens.add({ targets: root, y: root.y - 3, duration: 900 + Math.random() * 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    private removeDropSprite(id: string, fly: boolean) {
        const s = this.dropSprites.get(id);
        if (!s) return;
        this.dropSprites.delete(id);
        if (fly) this.tweens.add({ targets: s, scale: 1.6, alpha: 0, duration: 200, onComplete: () => s.destroy() });
        else s.destroy();
    }

    private spawnTerminal() {
        const p = toPixel(TERMINAL_CELL);
        const c = this.add.container(p.x, p.y).setDepth(7);
        const halo = this.add.circle(0, 0, 16, 0x63b3ed, 0.16);
        const ring = this.add.circle(0, 0, 12).setStrokeStyle(2, 0x63b3ed, 0.9);
        const base = this.add.rectangle(0, 0, TILE_SIZE - 4, TILE_SIZE - 4, 0x2b6cb0, 0.98).setStrokeStyle(2, 0x9fd8ff);
        const icon = this.add.text(0, 0, '📡', { fontSize: '13px' }).setOrigin(0.5);
        const label = this.add.text(0, -25, 'РЫНОК', { fontSize: '10px', color: '#9fd8ff', fontStyle: 'bold', stroke: '#04101f', strokeThickness: 3 }).setOrigin(0.5);
        const hint = this.add.text(0, 20, 'лента → экспорт', { fontSize: '8px', color: '#63b3ed', stroke: '#04101f', strokeThickness: 2 }).setOrigin(0.5);
        const hit = this.add.zone(0, 0, TILE_SIZE + 6, TILE_SIZE + 6).setInteractive({ useHandCursor: true });
        hit.on('pointerdown', () => {
            unlockAudio();
            const s = useGameStore.getState();
            if (s.tool && (s.tool.kind === 'belt' || s.tool.kind === 'splitter')) { this.connectTerminal(); return; }
            this.goToTerminal();
        });
        hit.on('pointerover', () => c.setScale(1.14));
        hit.on('pointerout', () => c.setScale(1));
        c.add([halo, ring, base, icon, label, hint, hit]);
        this.tweens.add({ targets: ring, scale: 2, alpha: 0, duration: 1400, repeat: -1, ease: 'Sine.easeOut' });
        this.tweens.add({ targets: halo, scale: 1.25, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    private goToTerminal() {
        const st = useGameStore.getState();
        if (st.tool) { st.setTool(null); this.clearGhost(); }
        if (st.marketOpen) return;
        if (this.busy) this.cancel();
        const open = () => { useGameStore.getState().setMarketOpen(true); sfx.open(); };
        const r = this.radius;
        for (const d of DIRS) {
            const spot: Coord = { x: TERMINAL_CELL.x + d.x, y: TERMINAL_CELL.y + d.y };
            if (!isOnIsland(spot.x, spot.y, r) || this.blocked.has(key(spot))) continue;
            const path = findPath(this.playerCell, spot, this.blocked, r);
            if (path.length === 0) continue;
            this.pending = open;
            this.path = path.slice(1);
            this.busy = true;
            this.drawPath(path);
            this.step();
            return;
        }
        open();
    }

    // ---------- игрок ----------

    private cancel() {
        this.attackId = null;
        this.pending = null;
        this.path = [];
        this.pathGfx.clear();
        this.busy = false;
        this.tweens.killTweensOf(this.player);
        this.player.setScale(1);
        const p = toPixel(this.playerCell);
        this.player.setPosition(p.x, p.y);
    }

    private attack(node: ResourceNode) {
        if (this.busy) this.cancel();
        const r = this.radius;
        for (const d of DIRS) {
            const spot: Coord = { x: node.x + d.x, y: node.y + d.y };
            if (!isOnIsland(spot.x, spot.y, r) || this.blocked.has(key(spot))) continue;
            this.walkTo(spot, () => this.hitLoop(node.id));
            return;
        }
        this.floatText(this.player.x, this.player.y - 24, 'Не подойти', '#ff8a8a', 11);
    }

    private hitLoop(id: string) {
        const st = useGameStore.getState();
        const node = st.nodes.find((n) => n.id === id);
        if (!node) { this.busy = false; return; }
        this.attackId = id;
        this.busy = true;
        const ns = this.nodeSprites.get(id);
        const p = toPixel(node);
        this.aim = Math.atan2(p.y - this.player.y, p.x - this.player.x);
        this.tweens.add({ targets: this.player, scale: 0.78, duration: 110, yoyo: true });
        if (ns) this.tweens.add({ targets: ns.root, x: p.x + 2, duration: 60, yoyo: true, repeat: 1 });
        const dmg = playerDamage(st.skills);
        const res = st.hitNode(id, dmg);
        this.burst(p.x, p.y, ITEMS[node.type].color, 6);
        if (dmg > 1) this.floatText(p.x, p.y - 10, '−' + dmg, '#ff8a8a', 10);
        sfx.hit();
        if (res.destroyed) {
            this.removeNodeSprite(id);
            for (const d of res.drops) this.addDropSprite(d);
            this.rebuildBlocked();
            this.burst(p.x, p.y, ITEMS[node.type].color, 16);
            this.floatText(p.x, p.y - 18, '💥 ' + res.drops.length + ' выпало', '#ffd700', 12);
            this.cameras.main.shake(90, 0.0025);
            sfx.break();
            this.attackId = null;
            this.busy = false;
            return;
        }
        this.time.delayedCall(HIT_MS / st.speed, () => { if (this.attackId === id) this.hitLoop(id); });
    }

    private collectUnderPlayer() {
        const st = useGameStore.getState();
        const c = this.playerCell;
        if (!st.drops.some((d) => Math.abs(d.x - c.x) <= PICK_RADIUS && Math.abs(d.y - c.y) <= PICK_RADIUS)) return;
        const got = st.pickDropsAt(c.x, c.y, 6);
        for (const d of got) {
            this.removeDropSprite(d.id, true);
            this.floatText(this.player.x, this.player.y - 20 - Math.random() * 8, '+1 ' + ITEMS[d.type].icon, '#7ef0b2', 11);
        }
        if (got.length > 0) sfx.pickup();
    }

    private enterBuilding(b: Building) {
        const st = useGameStore.getState();
        if (!isBuilt(b)) {
            const cost = rushCost(b, Date.now());
            if (st.rushBuilding(b.id)) {
                this.floatText(this.player.x, this.player.y - 24, '⚡ −' + cost + ' 💰', '#ffd700', 11);
                sfx.buy();
            } else {
                this.floatText(this.player.x, this.player.y - 24, 'Нужно ' + cost + ' 💰', '#ff8a8a', 11);
                sfx.error();
            }
            return;
        }
        if (this.busy) this.cancel();
        const r = this.radius;
        for (const c of footprint(b.type, b.x, b.y)) {
            for (const d of DIRS) {
                const spot: Coord = { x: c.x + d.x, y: c.y + d.y };
                if (!isOnIsland(spot.x, spot.y, r) || this.blocked.has(key(spot))) continue;
                const path = findPath(this.playerCell, spot, this.blocked, r);
                if (path.length === 0) continue;
                this.pending = () => { useGameStore.getState().setInside(b.id); sfx.open(); };
                this.path = path.slice(1);
                this.busy = true;
                this.drawPath(path);
                this.step();
                return;
            }
        }
        useGameStore.getState().setInside(b.id);
        sfx.open();
    }

    private walkTo(cell: Coord, then: (() => void) | null) {
        const r = this.radius;
        if (!isOnIsland(cell.x, cell.y, r) || this.blocked.has(key(cell))) return;
        const path = findPath(this.playerCell, cell, this.blocked, r);
        if (path.length === 0) return;
        this.pending = then;
        this.path = path.slice(1);
        this.busy = true;
        this.drawPath(path);
        this.step();
    }

    private step() {
        const next = this.path.shift();
        if (!next) {
            this.pathGfx.clear();
            this.busy = false;
            const cb = this.pending;
            this.pending = null;
            if (cb) cb();
            return;
        }
        const p = toPixel(next);
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y);
        const st = useGameStore.getState();
        const speed = MOVE_SPEED * st.speed * playerSpeedMul(st.skills);
        this.tweens.add({
            targets: this.player, x: p.x, y: p.y,
            duration: (d / speed) * 1000,
            ease: 'Linear',
            onComplete: () => {
                this.playerCell = next;
                useGameStore.getState().setPlayerCell(next);
                this.collectUnderPlayer();
                this.step();
            },
        });
    }

    private drawPath(path: Coord[]) {
        this.pathGfx.clear();
        this.pathGfx.fillStyle(0xffd700, 0.55);
        for (const c of path) {
            const p = toPixel(c);
            this.pathGfx.fillCircle(p.x, p.y, 3.5);
        }
    }

    // ---------- роботы: координация ----------

    private pruneClaims(st: { nodes: ResourceNode[]; drops: Drop[]; buildings: Building[] }) {
        const nodeIds = new Set(st.nodes.map((n) => n.id));
        for (const id of this.claimNode) if (!nodeIds.has(id)) this.claimNode.delete(id);
        const dropIds = new Set(st.drops.map((d) => d.id));
        for (const id of this.claimDrop) if (!dropIds.has(id)) this.claimDrop.delete(id);
        const bldIds = new Set(st.buildings.map((b) => b.id));
        for (const id of this.claimBld) if (!bldIds.has(id)) this.claimBld.delete(id);
    }

    private claimSetOf(kind: BotClaim['kind']): Set<string> {
        return kind === 'node' ? this.claimNode : kind === 'drop' ? this.claimDrop : this.claimBld;
    }

    private acquire(bot: Bot, kind: BotClaim['kind'], id: string) {
        this.release(bot);
        bot.claim = { kind, id };
        this.claimSetOf(kind).add(id);
    }

    private release(bot: Bot) {
        if (!bot.claim) return;
        this.claimSetOf(bot.claim.kind).delete(bot.claim.id);
        bot.claim = null;
    }

    private syncBots(roster: Robot[]) {
        for (const r of roster) {
            if (this.bots.has(r.id)) continue;
            const spot: Coord = { x: TERMINAL_CELL.x, y: TERMINAL_CELL.y + 1 };
            const p = toPixel(spot);
            const cfg = ROBOTS[r.kind];
            const root = this.add.container(p.x + (this.bots.size % 3 - 1) * 6, p.y).setDepth(11);
            const shadow = this.add.ellipse(0, 6, 14, 6, 0x000000, 0.28);
            const body = this.add.rectangle(0, 0, 14, 14, cfg.color, 1).setStrokeStyle(1, 0x63b3ed);
            const face = this.add.text(-1, 0, cfg.icon, { fontSize: '10px' }).setOrigin(0.5);
            const badge = this.add.text(7, 6, cfg.badge, { fontSize: '8px' }).setOrigin(0.5);
            const carry = this.add.text(0, -13, '', { fontSize: '10px' }).setOrigin(0.5);
            root.add([shadow, body, face, badge, carry]);
            const bot: Bot = {
                id: r.id, kind: r.kind, root, carry, cell: { ...spot }, path: [],
                carrying: null, claim: null, wantItem: null, idleUntil: 0,
            };
            this.bots.set(r.id, bot);
            // стартовая рассинхронизация, чтобы роботы не думали в один кадр
            this.time.delayedCall(150 + Math.random() * 700, () => this.botThink(bot));
        }
    }

    private botStep(bot: Bot, done: () => void) {
        const next = bot.path.shift();
        if (!next) { done(); return; }
        const p = toPixel(next);
        const d = Phaser.Math.Distance.Between(bot.root.x, bot.root.y, p.x, p.y);
        const st = useGameStore.getState();
        const speed = ROBOTS[bot.kind].speed * st.speed * robotSpeedMul(st.skills);
        this.tweens.add({
            targets: bot.root, x: p.x, y: p.y,
            duration: Math.max(50, (d / speed) * 1000),
            ease: 'Linear',
            onComplete: () => { bot.cell = next; this.botStep(bot, done); },
        });
    }

    private botGo(bot: Bot, spot: Coord, done: () => void): boolean {
        const path = findPath(bot.cell, spot, this.blocked, this.radius);
        if (path.length === 0) return false;
        bot.path = path.slice(1);
        this.botStep(bot, done);
        return true;
    }

    private around(cells: Coord[], bot: Bot, done: () => void): boolean {
        const r = this.radius;
        for (const c of cells) {
            for (const d of DIRS) {
                const spot: Coord = { x: c.x + d.x, y: c.y + d.y };
                if (!isOnIsland(spot.x, spot.y, r) || this.blocked.has(key(spot))) continue;
                if (this.botGo(bot, spot, done)) return true;
            }
        }
        return false;
    }

    private botIdle(bot: Bot, ms: number) {
        bot.idleUntil = Date.now() + ms;
        this.time.delayedCall(ms, () => this.botThink(bot));
    }

    private botThink(bot: Bot) {
        const st = useGameStore.getState();
        const now = Date.now();
        if (now < bot.idleUntil) {
            this.time.delayedCall(now < bot.idleUntil ? bot.idleUntil - now : 50, () => this.botThink(bot));
            return;
        }
        this.pruneClaims(st);
        this.release(bot);

        if (bot.kind === 'breaker') {
            const nodes = st.nodes
                .filter((n) => !this.claimNode.has(n.id))
                .map((n) => ({ n, d: Math.abs(n.x - bot.cell.x) + Math.abs(n.y - bot.cell.y) }))
                .sort((a, b) => a.d - b.d);
            for (const c of nodes) {
                const nid = c.n.id;
                if (this.around([{ x: c.n.x, y: c.n.y }], bot, () => this.botBreak(bot, nid))) {
                    this.acquire(bot, 'node', nid);
                    return;
                }
            }
            this.botIdle(bot, 2000 + Math.random() * 1400);
            return;
        }

        if (bot.carrying) { this.botDeliver(bot); return; }

        const outBuildings = st.buildings.filter((b) => isBuilt(b) && !isStorage(b.type)
            && !this.claimBld.has(b.id)
            && (Object.keys(b.output) as ItemType[]).some((k) => (b.output[k] ?? 0) > 0));
        for (const b of outBuildings) {
            const bid = b.id;
            if (this.around(footprint(b.type, b.x, b.y), bot, () => this.botLoadOutput(bot, bid))) {
                this.acquire(bot, 'bld', bid);
                return;
            }
        }

        const consumers = st.buildings.filter((b) => isBuilt(b) && RECIPES[b.type]);
        for (const store of st.buildings.filter((b) => isBuilt(b) && isStorage(b.type) && !this.claimBld.has(b.id))) {
            let want: ItemType | null = null;
            for (const slot of slotsOf(store)) {
                const item = slot.item;
                if (!item || slot.n <= 0) continue;
                const need = consumers.some((c) => {
                    const r = RECIPES[c.type];
                    if (!r) return false;
                    return (r.in[item] ?? 0) > 0 && (c.input[item] ?? 0) < BUFFER_CAP;
                });
                if (need) { want = item; break; }
            }
            if (!want) continue;
            const sid = store.id;
            if (this.around(footprint(store.type, store.x, store.y), bot, () => this.botLoadStored(bot, sid, want))) {
                this.acquire(bot, 'bld', sid);
                return;
            }
        }

        const drops = st.drops
            .filter((d) => !this.claimDrop.has(d.id))
            .map((d) => ({ d, dist: Math.abs(d.x - bot.cell.x) + Math.abs(d.y - bot.cell.y) }))
            .sort((a, b) => a.dist - b.dist);
        for (const c of drops) {
            const did = c.d.id;
            if (this.botGo(bot, { x: c.d.x, y: c.d.y }, () => this.botPick(bot, did))) {
                this.acquire(bot, 'drop', did);
                return;
            }
        }
        this.botIdle(bot, 1500 + Math.random() * 1200);
    }

    private botBreak(bot: Bot, id: string) {
        const st = useGameStore.getState();
        const node = st.nodes.find((n) => n.id === id);
        if (!node) { this.release(bot); this.botThink(bot); return; }
        this.tweens.add({ targets: bot.root, scale: 0.8, duration: 130, yoyo: true });
        const res = st.hitNode(node.id, 1);
        const p = toPixel(node);
        this.burst(p.x, p.y, ITEMS[node.type].color, 4);
        if (res.destroyed) {
            this.removeNodeSprite(node.id);
            for (const d of res.drops) this.addDropSprite(d);
            this.rebuildBlocked();
            this.burst(p.x, p.y, ITEMS[node.type].color, 12);
            sfx.break();
            this.release(bot);
            this.time.delayedCall(220 + Math.random() * 260, () => this.botThink(bot));
            return;
        }
        this.time.delayedCall(ROBOTS.breaker.actMs / st.speed, () => this.botBreak(bot, id));
    }

    private botPick(bot: Bot, dropId: string) {
        const st = useGameStore.getState();
        const got = st.pickDropsAt(bot.cell.x, bot.cell.y, haulerCarry(st.skills, st.techs));
        this.release(bot);
        this.claimDrop.delete(dropId);
        if (got.length === 0) { this.botThink(bot); return; }
        for (const d of got) this.removeDropSprite(d.id, true);
        bot.carrying = { item: got[0].type, n: got.length };
        bot.carry.setText(ITEMS[got[0].type].icon + (got.length > 1 ? got.length : ''));
        sfx.pickup();
        this.botDeliver(bot);
    }

    private botLoadOutput(bot: Bot, id: string) {
        const st = useGameStore.getState();
        const took = st.takeOutput(id, haulerCarry(st.skills, st.techs));
        this.release(bot);
        if (!took) { this.botThink(bot); return; }
        bot.carrying = took;
        bot.carry.setText(ITEMS[took.item].icon + (took.n > 1 ? took.n : ''));
        sfx.deposit();
        this.botDeliver(bot);
    }

    private botLoadStored(bot: Bot, id: string, prefer: ItemType | null) {
        const st = useGameStore.getState();
        const took = st.takeStored(id, haulerCarry(st.skills, st.techs), prefer);
        this.release(bot);
        if (!took) { this.botThink(bot); return; }
        bot.carrying = took;
        bot.carry.setText(ITEMS[took.item].icon + (took.n > 1 ? took.n : ''));
        sfx.deposit();
        this.botDeliver(bot);
    }

    private targetCells(buildings: Building[], target: DeliverTarget): Coord[] {
        if (target.kind === 'terminal') return [TERMINAL_CELL];
        const b = buildings.find((x) => x.id === target.id);
        return b ? footprint(b.type, b.x, b.y) : [];
    }

    private botDeliver(bot: Bot) {
        const st = useGameStore.getState();
        const load = bot.carrying;
        if (!load) { this.release(bot); this.botThink(bot); return; }
        const isRaw = (RESOURCES as Record<string, unknown>)[load.item] !== undefined;

        const plan: DeliverTarget[] = [];
        if (isRaw) {
            for (const c of st.buildings) {
                const r = RECIPES[c.type];
                if (!isBuilt(c) || !r) continue;
                if ((r.in[load.item] ?? 0) > 0 && (c.input[load.item] ?? 0) < BUFFER_CAP) plan.push({ kind: 'consumer', id: c.id });
            }
        }
        for (const w of st.buildings) {
            if (isBuilt(w) && isStorage(w.type) && storeAccepts(slotsOf(w), load.item)) plan.push({ kind: 'storage', id: w.id });
        }
        if (!isRaw) plan.push({ kind: 'terminal' });

        for (const target of plan) {
            const cells = this.targetCells(st.buildings, target);
            if (this.around(cells, bot, () => this.botUnload(bot, target))) return;
        }

        if (isRaw) {
            const made = st.dropBack(load.item as ResourceType, load.n, bot.cell.x, bot.cell.y);
            for (const d of made) this.addDropSprite(d);
            this.floatText(bot.root.x, bot.root.y - 16, 'нет места — лежит', '#f6ad55', 10);
            bot.carrying = null;
            bot.carry.setText('');
            this.release(bot);
            this.botIdle(bot, 5000 + Math.random() * 2000);
            return;
        }
        this.botUnload(bot, { kind: 'terminal' });
    }

    private botUnload(bot: Bot, target: DeliverTarget) {
        const st = useGameStore.getState();
        const load = bot.carrying;
        if (load) {
            let left = load.n;
            if (target.kind !== 'terminal') left -= st.depositBuilding(target.id, load.item, load.n);
            if (left > 0) st.addStock(load.item, left);
            this.floatText(bot.root.x, bot.root.y - 16, '+' + load.n + ' ' + ITEMS[load.item].icon, '#7ef0b2', 10);
            this.burst(bot.root.x, bot.root.y, target.kind === 'storage' ? 0x4fd1c5 : 0x63b3ed, 5);
            sfx.deposit();
        }
        bot.carrying = null;
        bot.carry.setText('');
        bot.wantItem = null;
        this.release(bot);
        this.time.delayedCall(120 + Math.random() * 240, () => this.botThink(bot));
    }

    // ---------- размещение ----------

    private buildIssue(type: BuildingType, cell: Coord): string | null {
        const st = useGameStore.getState();
        return placementIssue(
            type, cell.x, cell.y, this.blocked, this.playerCell, this.radius,
            st.money, st.level, st.belts, st.splitters, TERMINAL_CELL, st.techs,
        );
    }

    private tryPlace(type: BuildingType, cell: Coord) {
        const issue = this.buildIssue(type, cell);
        const p = toPixel(cell);
        if (issue) {
            this.floatText(p.x, p.y - 18, '⛔ ' + issue, '#ff8a8a', 11);
            sfx.error();
            return;
        }
        const ok = useGameStore.getState().placeBuilding(type, cell.x, cell.y);
        if (!ok) {
            this.floatText(p.x, p.y - 18, '⛔ здесь нельзя строить', '#ff8a8a', 11);
            sfx.error();
            return;
        }
        const list = useGameStore.getState().buildings;
        this.addBuildingSprite(list[list.length - 1]);
        this.rebuildBlocked();
        this.clearGhost();
        this.cameras.main.shake(80, 0.002);
        const cfg = BUILDINGS[type];
        this.floatText(p.x, p.y - 22, cfg.icon + ' ' + cfg.name + ' · −' + cfg.price + ' 💰', '#ffd700', 12);
        sfx.place();
    }

    private clearGhost() {
        this.ghost.clear();
        this.ghostLabel.setVisible(false);
    }

    private setGhostLabel(x: number, y: number, text: string, ok: boolean) {
        this.ghostLabel.setText(text).setColor(ok ? '#9ff5ec' : '#ff8a8a').setPosition(x, y).setVisible(true);
    }

    private drawGhost(cell: Coord) {
        const st = useGameStore.getState();
        this.ghost.clear();
        if (!st.tool) { this.ghostLabel.setVisible(false); return; }
        const a = toPixel(cell);
        const half = TILE_SIZE / 2;
        const r = this.radius;

        if (st.tool.kind === 'demolish') {
            const k = key(cell);
            const belt = st.belts[k];
            const split = st.splitters[k];
            const b = buildingAt(st.buildings, cell.x, cell.y);
            const refund = belt ? BELT.refund : split ? SPLITTER.refund : b ? Math.round(BUILDINGS[b.type].price * DEMOLISH_REFUND) : 0;
            const hit = !!belt || !!split || !!b;
            this.ghost.lineStyle(2, hit ? 0xff5a5a : 0x5a6b82, 0.95);
            this.ghost.strokeRect(a.x - half, a.y - half, TILE_SIZE, TILE_SIZE);
            if (hit) {
                this.ghost.fillStyle(0xff5a5a, 0.18);
                this.ghost.fillRect(a.x - half, a.y - half, TILE_SIZE, TILE_SIZE);
                this.ghost.lineBetween(a.x - 5, a.y - 5, a.x + 5, a.y + 5);
                this.ghost.lineBetween(a.x + 5, a.y - 5, a.x - 5, a.y + 5);
            }
            this.setGhostLabel(a.x, a.y - half - 6, hit ? '🗑 снести · +' + refund + ' 💰' : 'нечего сносить', hit);
            return;
        }

        if (st.tool.kind === 'belt' || st.tool.kind === 'splitter') {
            const kind = st.tool.kind;
            if (isTerminalCell(cell.x, cell.y)) {
                this.ghost.lineStyle(2, 0x7ef0b2, 0.95);
                this.ghost.strokeRect(a.x - half, a.y - half, TILE_SIZE, TILE_SIZE);
                this.ghost.fillStyle(0x7ef0b2, 0.22);
                this.ghost.fillRect(a.x - half, a.y - half, TILE_SIZE, TILE_SIZE);
                this.setGhostLabel(a.x, a.y - half - 6, '📡 развернуть ленты в рынок', true);
                return;
            }
            const issue = this.flowIssue(cell, kind);
            const ok = issue === null;
            const col = ok ? (kind === 'splitter' ? 0x9fd8ff : 0x4fd1c5) : 0xe53e3e;
            this.ghost.fillStyle(col, 0.22);
            this.ghost.fillRect(a.x - half + 1, a.y - half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            this.ghost.lineStyle(2, col, 0.95);
            this.ghost.strokeRect(a.x - half + 1, a.y - half + 1, TILE_SIZE - 2, TILE_SIZE - 2);
            const v = DIR_VEC[st.beltDir];
            if (kind === 'belt') {
                const px = -v.y;
                const py = v.x;
                this.ghost.fillStyle(ok ? 0x9ff5ec : 0xffb3b3, 0.95);
                this.ghost.fillTriangle(
                    a.x + v.x * 6, a.y + v.y * 6,
                    a.x + px * 5 - v.x * 3, a.y + py * 5 - v.y * 3,
                    a.x - px * 5 - v.x * 3, a.y - py * 5 - v.y * 3,
                );
            } else {
                for (const o of splitterOuts(st.beltDir)) {
                    const ov = DIR_VEC[o.dir];
                    this.ghost.lineStyle(2, col, 0.95);
                    this.ghost.lineBetween(a.x, a.y, a.x + ov.x * half, a.y + ov.y * half);
                }
                this.ghost.fillStyle(col, 1);
                this.ghost.fillCircle(a.x, a.y, 3);
            }
            const price = kind === 'belt' ? BELT.price : SPLITTER.price;
            const label = ok
                ? (kind === 'belt' ? '🔗 лента' : '🔀 тройник') + ' · ' + price + ' 💰 · F поворот'
                : '⛔ ' + issue;
            this.setGhostLabel(a.x, a.y - half - 6, label, ok);
            return;
        }

        const type = st.tool.type;
        const cfg = BUILDINGS[type];
        const issue = this.buildIssue(type, cell);
        const ok = issue === null;
        const w = cfg.w * TILE_SIZE;
        const h = cfg.h * TILE_SIZE;
        this.ghost.fillStyle(ok ? 0x48bb78 : 0xe53e3e, 0.4);
        this.ghost.fillRect(a.x - half, a.y - half, w, h);
        this.ghost.lineStyle(2, ok ? 0x48bb78 : 0xe53e3e, 0.9);
        this.ghost.strokeRect(a.x - half, a.y - half, w, h);
        for (const c of footprint(type, cell.x, cell.y)) {
            const cp = toPixel(c);
            this.ghost.lineStyle(1, ok ? 0x9ff5ec : 0xffb3b3, 0.35);
            this.ghost.strokeRect(cp.x - half + 2, cp.y - half + 2, TILE_SIZE - 4, TILE_SIZE - 4);
        }
        const label = ok
            ? cfg.icon + ' ' + cfg.name + ' · ' + cfg.w + '×' + cfg.h + ' · ' + cfg.price + ' 💰'
            : '⛔ ' + issue;
        this.setGhostLabel(a.x + (w - TILE_SIZE) / 2, a.y - half - 6, label, ok);
    }

    private addBuildingSprite(b: Building) {
        const cfg = BUILDINGS[b.type];
        const a = toPixel({ x: b.x, y: b.y });
        const px = a.x - TILE_SIZE / 2;
        const py = a.y - TILE_SIZE / 2;
        const w = cfg.w * TILE_SIZE;
        const h = cfg.h * TILE_SIZE;
        const cx = px + w / 2;
        const cy = py + h / 2;
        const root = this.add.container(0, 0).setDepth(3);
        const body = this.add.rectangle(cx, cy, w - 2, h - 2, cfg.color, 0.92).setStrokeStyle(2, isStorage(b.type) ? 0x4fd1c5 : 0xffffff, isStorage(b.type) ? 0.8 : 0.45);
        const icon = this.add.text(cx, cy, cfg.icon, { fontSize: Math.round(Math.min(w, h) * 0.45) + 'px' }).setOrigin(0.5);
        const bar = this.add.graphics();
        const status = this.add.text(px + w - 3, py - 6, '', { fontSize: '9px', color: '#9ff5ec', stroke: '#000', strokeThickness: 2 }).setOrigin(1, 1).setVisible(false);
        root.add([body, icon, bar, status]);
        const done = isBuilt(b);
        root.setAlpha(done ? 1 : 0.65);
        this.buildingSprites.set(b.id, { root, bar, status, done, cx, cy });
    }

    private drawBar(s: BuildingSprite, b: Building, t: number, color: number) {
        const cfg = BUILDINGS[b.type];
        const a = toPixel({ x: b.x, y: b.y });
        const px = a.x - TILE_SIZE / 2;
        const py = a.y - TILE_SIZE / 2 + cfg.h * TILE_SIZE - 6;
        const w = cfg.w * TILE_SIZE;
        s.bar.clear();
        s.bar.fillStyle(0x000000, 0.6);
        s.bar.fillRect(px + 2, py, w - 4, 4);
        s.bar.fillStyle(color, 1);
        s.bar.fillRect(px + 2, py, Math.max(0, w - 4) * Phaser.Math.Clamp(t, 0, 1), 4);
    }

    // ---------- эффекты ----------

    private floatText(x: number, y: number, str: string, color: string, size = 12) {
        const t = this.add.text(x, y, str, {
            fontSize: size + 'px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(30);
        this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 1100, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
    }

    private burst(x: number, y: number, tint: number, count: number) {
        const e = this.add.particles(x, y, 'spark', {
            speed: { min: 30, max: 130 }, lifespan: 450, scale: { start: 0.8, end: 0 },
            tint, quantity: count, emitting: false,
        }).setDepth(25);
        e.explode(count);
        this.time.delayedCall(700, () => e.destroy());
    }
}