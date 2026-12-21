import Phaser from 'phaser';
import type { Building, BuildingType, Coord, Drop, ItemType, ResourceNode, Robot, RobotKind } from '../types';
import {
    TILE_SIZE, MAP_RADIUS, MOVE_SPEED, HIT_MS, PICK_RADIUS, RESOURCES, ITEMS, BUILDINGS, RECIPES,
    TERMINAL_CELL, ROBOTS, BUFFER_CAP, DROP_TTL,
} from '../config';
import { isOnIsland, key, toPixel, fromPixel } from '../grid';
import { findPath } from '../pathfinding';
import { footprint, canPlace, isBuilt } from '../buildings';
import { has, recipeText, rushCost, speedOf, energyCost, outputFull } from '../economy';
import { useGameStore, buildingAt, isReservedCell } from '../../state/store';
import { sfx, unlockAudio } from '../sound';

interface BuildingSprite {
    root: Phaser.GameObjects.Container;
    bar: Phaser.GameObjects.Graphics;
    status: Phaser.GameObjects.Text;
    done: boolean;
    cx: number;
    cy: number;
}

interface NodeSprite {
    root: Phaser.GameObjects.Container;
    hp: Phaser.GameObjects.Graphics;
    icon: Phaser.GameObjects.Text;
}

interface Bot {
    id: string;
    kind: RobotKind;
    root: Phaser.GameObjects.Container;
    carry: Phaser.GameObjects.Text;
    cell: Coord;
    path: Coord[];
    carrying: { item: ItemType; n: number } | null;
    targetNode: string | null;
    targetBuilding: string | null;
    busy: boolean;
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
    private pathGfx!: Phaser.GameObjects.Graphics;
    private ghost!: Phaser.GameObjects.Graphics;
    private pending: (() => void) | null = null;
    private attackId: string | null = null;
    private buildingSprites = new Map<string, BuildingSprite>();
    private bots = new Map<string, Bot>();
    private unsub: (() => void) | null = null;
    private aim = 0;

    constructor() { super('IslandScene'); }

    create() {
        const st = useGameStore.getState();
        this.blocked = new Set();
        this.nodeSprites = new Map();
        this.dropSprites = new Map();
        this.buildingSprites = new Map();
        this.bots = new Map();
        this.path = [];
        this.busy = false;
        this.pending = null;
        this.attackId = null;
        this.playerCell = { ...st.playerCell };

        const spark = this.make.graphics({ x: 0, y: 0 }, false);
        spark.fillStyle(0xffffff, 1);
        spark.fillCircle(4, 4, 4);
        spark.generateTexture('spark', 8, 8);
        spark.destroy();

        this.drawIsland();
        this.pathGfx = this.add.graphics().setDepth(2);
        this.ghost = this.add.graphics().setDepth(20);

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
            this.cameras.main.setZoom(Phaser.Math.Clamp(z, 0.2, 2.6));
        });

        this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
            const w = this.cameras.main.getWorldPoint(p.x, p.y);
            this.aim = Math.atan2(w.y - this.player.y, w.x - this.player.x);
            const placing = useGameStore.getState().placing;
            if (!placing) { this.ghost.clear(); return; }
            this.drawGhost(placing, fromPixel(w.x, w.y));
        });

        this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
            unlockAudio();
            const state = useGameStore.getState();
            const w = this.cameras.main.getWorldPoint(p.x, p.y);
            const cell = fromPixel(w.x, w.y);
            if (state.placing) {
                if (p.rightButtonDown()) { state.setPlacing(null); this.ghost.clear(); return; }
                this.tryPlace(state.placing, cell);
                return;
            }
            const node = state.nodes.find((n) => n.x === cell.x && n.y === cell.y);
            if (node && (p.rightButtonDown() || state.mode === 'break')) { this.attack(node); return; }
            const b = buildingAt(state.buildings, cell.x, cell.y);
            if (b && !p.rightButtonDown()) { this.enterBuilding(b); return; }
            if (this.busy) { this.cancel(); }
            this.walkTo(cell, null);
        });

        this.input.keyboard?.on('keydown-ESC', () => {
            const s = useGameStore.getState();
            if (s.placing) { s.setPlacing(null); this.ghost.clear(); }
            this.cancel();
        });
        this.input.keyboard?.on('keydown-Q', () => useGameStore.getState().setMode('move'));
        this.input.keyboard?.on('keydown-E', () => useGameStore.getState().setMode('break'));

        this.unsub = useGameStore.subscribe((s, prev) => {
            if (s.placing !== prev.placing) this.ghost.clear();
            if (s.worldKey !== prev.worldKey) this.scene.restart();
        });
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.unsub?.(); this.unsub = null; });
    }

    update() {
        const now = Date.now();
        const st = useGameStore.getState();
        const events = st.tick(now);

        this.player.setRotation(this.aim);
        this.tool.setRotation(-this.aim);
        this.tool.setText(st.mode === 'break' ? '⛏️' : '🖱️');

        this.syncBots(st.robots);
        this.collectUnderPlayer();

        let spawnSound = false;
        for (const ev of events) {
            if (ev.kind === 'built') {
                const s = this.buildingSprites.get(ev.buildingId);
                if (s) { s.done = true; s.root.setAlpha(1); this.burst(s.cx, s.cy, 0xffd700, 14); this.floatText(s.cx, s.cy - 20, '✔ построено', '#ffd700'); }
                sfx.built();
            } else if (ev.kind === 'produced') {
                const s = this.buildingSprites.get(ev.buildingId);
                const it = ITEMS[ev.item];
                if (s) { this.burst(s.cx, s.cy, it.color, 10); this.floatText(s.cx, s.cy - 18, '+' + ev.count + ' ' + it.icon, '#7ef0b2'); }
                sfx.produce();
            } else if (ev.kind === 'spawned') {
                this.addNodeSprite(ev.node, true);
                this.rebuildBlocked();
                spawnSound = true;
            } else if (ev.kind === 'expired') {
                for (const id of ev.dropIds) {
                    const d = this.dropSprites.get(id);
                    if (d) { this.tweens.add({ targets: d, alpha: 0, scale: 0, duration: 260, onComplete: () => d.destroy() }); this.dropSprites.delete(id); }
                }
            } else if (ev.kind === 'levelup') {
                this.cameras.main.flash(180, 255, 215, 80);
                this.floatText(this.player.x, this.player.y - 28, '⭐ УРОВЕНЬ ' + ev.level, '#ffd700', 16);
                this.burst(this.player.x, this.player.y, 0xffd700, 18);
                sfx.level();
            }
        }
        if (spawnSound) sfx.spawn();

        for (const [id, ns] of this.nodeSprites) {
            const n = useGameStore.getState().nodes.find((x) => x.id === id);
            if (!n) continue;
            this.drawNodeHp(ns, n);
        }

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
            if (b.type === 'warehouse') { s.status.setText('⚡+5').setVisible(true); s.bar.clear(); continue; }
            if (b.cycleStartedAt !== null && recipe) {
                const t = Math.min(1, (now - b.cycleStartedAt) / (recipe.ms / speedOf(b)));
                this.drawBar(s, b, t, 0x63b3ed);
                s.status.setVisible(false);
            } else {
                s.bar.clear();
                const idle = recipe ? (!has(b.input, recipe.in) || st.energy < energyCost(b, recipe) || outputFull(b, recipe)) : false;
                s.status.setText('❗').setVisible(idle);
            }
        }
    }

    // ---------- мир ----------

    private drawIsland() {
        const g = this.add.graphics();
        const halfWidth = Math.ceil(MAP_RADIUS * Math.sqrt(3) / 2);
        for (let x = -halfWidth; x <= halfWidth; x++) {
            for (let y = -MAP_RADIUS; y <= MAP_RADIUS; y++) {
                if (!isOnIsland(x, y)) continue;
                const p = toPixel({ x, y });
                const center = x === 0 && y === 0;
                const d = Math.sqrt(x * x + y * y) / MAP_RADIUS;
                g.fillStyle(center ? 0x48bb78 : 0x3f4d63, center ? 0.95 : 0.55 - d * 0.18);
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
        this.nodeSprites.set(node.id, { root, hp, icon });
        this.drawNodeHp({ root, hp, icon }, node);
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
        ns.hp.fillRect(-w / 2, TILE_SIZE / 2 - 5, w * (node.hp / node.maxHp), 3);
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
        if (fly) {
            this.tweens.add({ targets: s, scale: 1.6, alpha: 0, duration: 200, onComplete: () => s.destroy() });
        } else s.destroy();
    }

    private spawnTerminal() {
        const p = toPixel(TERMINAL_CELL);
        const c = this.add.container(p.x, p.y).setDepth(5);
        const ring = this.add.circle(0, 0, 12).setStrokeStyle(2, 0x63b3ed, 0.9);
        const base = this.add.rectangle(0, 0, TILE_SIZE - 4, TILE_SIZE - 4, 0x2b6cb0, 0.95).setStrokeStyle(2, 0x63b3ed);
        const icon = this.add.text(0, 0, '📡', { fontSize: '13px' }).setOrigin(0.5);
        const label = this.add.text(0, -24, 'РЫНОК', { fontSize: '10px', color: '#63b3ed', fontStyle: 'bold' }).setOrigin(0.5);
        c.add([ring, base, icon, label]);
        this.tweens.add({ targets: ring, scale: 1.9, alpha: 0, duration: 1400, repeat: -1, ease: 'Sine.easeOut' });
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
    }

    private attack(node: ResourceNode) {
        if (this.busy) this.cancel();
        for (const d of DIRS) {
            const spot: Coord = { x: node.x + d.x, y: node.y + d.y };
            if (!isOnIsland(spot.x, spot.y) || this.blocked.has(key(spot))) continue;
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
        const res = st.hitNode(id, 1);
        this.burst(p.x, p.y, ITEMS[node.type].color, 6);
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
        const near = st.drops.filter((d) => Math.abs(d.x - c.x) <= PICK_RADIUS && Math.abs(d.y - c.y) <= PICK_RADIUS);
        if (near.length === 0) return;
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
            if (st.rushBuilding(b.id)) { this.floatText(this.player.x, this.player.y - 24, '⚡ −' + cost + ' 💰', '#ffd700', 11); sfx.buy(); }
            else { this.floatText(this.player.x, this.player.y - 24, 'Нужно ' + cost + ' 💰', '#ff8a8a', 11); sfx.error(); }
            return;
        }
        const cells = footprint(b.type, b.x, b.y);
        for (const c of cells) {
            for (const d of DIRS) {
                const spot: Coord = { x: c.x + d.x, y: c.y + d.y };
                if (!isOnIsland(spot.x, spot.y) || this.blocked.has(key(spot))) continue;
                this.walkTo(spot, () => { useGameStore.getState().setInside(b.id); sfx.open(); });
                return;
            }
        }
    }

    private walkTo(cell: Coord, then: (() => void) | null) {
        if (!isOnIsland(cell.x, cell.y) || this.blocked.has(key(cell))) return;
        const path = findPath(this.playerCell, cell, this.blocked);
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
        const speed = useGameStore.getState().speed;
        this.tweens.add({
            targets: this.player, x: p.x, y: p.y,
            duration: (d / (MOVE_SPEED * speed)) * 1000,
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

    // ---------- роботы ----------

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
            const bot: Bot = { id: r.id, kind: r.kind, root, carry, cell: { ...spot }, path: [], carrying: null, targetNode: null, targetBuilding: null, busy: false };
            this.bots.set(r.id, bot);
            this.botThink(bot);
        }
    }

    private botStep(bot: Bot, done: () => void) {
        const next = bot.path.shift();
        if (!next) { done(); return; }
        const p = toPixel(next);
        const d = Phaser.Math.Distance.Between(bot.root.x, bot.root.y, p.x, p.y);
        const speed = useGameStore.getState().speed;
        this.tweens.add({
            targets: bot.root, x: p.x, y: p.y,
            duration: Math.max(50, (d / (ROBOTS[bot.kind].speed * speed)) * 1000),
            ease: 'Linear',
            onComplete: () => { bot.cell = next; this.botStep(bot, done); },
        });
    }

    private botGo(bot: Bot, spot: Coord, done: () => void): boolean {
        const path = findPath(bot.cell, spot, this.blocked);
        if (path.length === 0) return false;
        bot.path = path.slice(1);
        this.botStep(bot, done);
        return true;
    }

    private botThink(bot: Bot) {
        const st = useGameStore.getState();
        if (bot.kind === 'breaker') {
            const nodes = st.nodes
                .map((n) => ({ n, d: Math.abs(n.x - bot.cell.x) + Math.abs(n.y - bot.cell.y) }))
                .sort((a, b) => a.d - b.d);
            for (const c of nodes) {
                for (const d of DIRS) {
                    const spot: Coord = { x: c.n.x + d.x, y: c.n.y + d.y };
                    if (!isOnIsland(spot.x, spot.y) || this.blocked.has(key(spot))) continue;
                    bot.targetNode = c.n.id;
                    if (this.botGo(bot, spot, () => this.botBreak(bot))) return;
                }
            }
            this.time.delayedCall(2500, () => this.botThink(bot));
            return;
        }

        if (bot.carrying) { this.botDeliver(bot); return; }

        const builtOut = st.buildings.filter((b) => isBuilt(b) && (Object.keys(b.output) as ItemType[]).some((k) => (b.output[k] ?? 0) > 0));
        for (const b of builtOut) {
            for (const c of footprint(b.type, b.x, b.y)) {
                for (const d of DIRS) {
                    const spot: Coord = { x: c.x + d.x, y: c.y + d.y };
                    if (!isOnIsland(spot.x, spot.y) || this.blocked.has(key(spot))) continue;
                    bot.targetBuilding = b.id;
                    if (this.botGo(bot, spot, () => this.botLoad(bot))) return;
                }
            }
        }

        const drops = st.drops
            .map((d) => ({ d, dist: Math.abs(d.x - bot.cell.x) + Math.abs(d.y - bot.cell.y) }))
            .sort((a, b) => a.dist - b.dist);
        for (const c of drops) {
            if (this.botGo(bot, { x: c.d.x, y: c.d.y }, () => this.botPick(bot))) return;
        }
        this.time.delayedCall(1800, () => this.botThink(bot));
    }

    private botBreak(bot: Bot) {
        const st = useGameStore.getState();
        const id = bot.targetNode;
        const node = id ? st.nodes.find((n) => n.id === id) : null;
        if (!node) { this.botThink(bot); return; }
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
            bot.targetNode = null;
            this.time.delayedCall(260, () => this.botThink(bot));
            return;
        }
        this.time.delayedCall(ROBOTS.breaker.actMs / st.speed, () => this.botBreak(bot));
    }

    private botPick(bot: Bot) {
        const st = useGameStore.getState();
        const got = st.pickDropsAt(bot.cell.x, bot.cell.y, ROBOTS.hauler.carry);
        if (got.length === 0) { this.botThink(bot); return; }
        for (const d of got) this.removeDropSprite(d.id, true);
        bot.carrying = { item: got[0].type, n: got.length };
        bot.carry.setText(ITEMS[got[0].type].icon + (got.length > 1 ? got.length : ''));
        sfx.pickup();
        this.botDeliver(bot);
    }

    private botLoad(bot: Bot) {
        const st = useGameStore.getState();
        const id = bot.targetBuilding;
        const took = id ? st.takeOutput(id, ROBOTS.hauler.carry) : null;
        if (!took) { this.botThink(bot); return; }
        bot.carrying = took;
        bot.targetBuilding = null;
        bot.carry.setText(ITEMS[took.item].icon + (took.n > 1 ? took.n : ''));
        sfx.deposit();
        this.botDeliver(bot);
    }

    private botDeliver(bot: Bot) {
        const st = useGameStore.getState();
        const load = bot.carrying;
        if (!load) { this.botThink(bot); return; }

        const consumers = st.buildings.filter((b) => {
            const r = RECIPES[b.type];
            return isBuilt(b) && r && (r.in[load.item] ?? 0) > 0 && (b.input[load.item] ?? 0) < BUFFER_CAP;
        });
        const isRaw = (RESOURCES as Record<string, unknown>)[load.item] !== undefined;
        const targets: Coord[][] = isRaw ? consumers.map((b) => footprint(b.type, b.x, b.y)) : [];
        for (const w of st.buildings.filter((b) => b.type === 'warehouse' && isBuilt(b))) targets.push(footprint(w.type, w.x, w.y));
        targets.push([TERMINAL_CELL]);

        for (let ti = 0; ti < targets.length; ti++) {
            const cells = targets[ti];
            for (const c of cells) {
                for (const d of DIRS) {
                    const spot: Coord = { x: c.x + d.x, y: c.y + d.y };
                    if (!isOnIsland(spot.x, spot.y) || this.blocked.has(key(spot))) continue;
                    const consumer = ti < consumers.length ? consumers[ti] : null;
                    if (this.botGo(bot, spot, () => this.botUnload(bot, consumer ? consumer.id : null))) return;
                }
            }
        }
        this.botUnload(bot, null);
    }

    private botUnload(bot: Bot, buildingId: string | null) {
        const st = useGameStore.getState();
        const load = bot.carrying;
        if (load) {
            let left = load.n;
            if (buildingId) left -= st.depositBuilding(buildingId, load.item, load.n);
            if (left > 0) st.addStock(load.item, left);
            this.floatText(bot.root.x, bot.root.y - 16, '+' + load.n + ' ' + ITEMS[load.item].icon, '#7ef0b2', 10);
            this.burst(bot.root.x, bot.root.y, 0x63b3ed, 5);
            sfx.deposit();
        }
        bot.carrying = null;
        bot.carry.setText('');
        bot.targetBuilding = null;
        this.botThink(bot);
    }

    // ---------- здания ----------

    private isReserved(type: BuildingType, cell: Coord): boolean {
        return footprint(type, cell.x, cell.y).some((c) => isReservedCell(c.x, c.y));
    }

    private tryPlace(type: BuildingType, cell: Coord) {
        if (this.isReserved(type, cell) || !canPlace(type, cell.x, cell.y, this.blocked, this.playerCell)) { sfx.error(); return; }
        const ok = useGameStore.getState().placeBuilding(type, cell.x, cell.y);
        if (!ok) { sfx.error(); return; }
        const list = useGameStore.getState().buildings;
        this.addBuildingSprite(list[list.length - 1]);
        this.rebuildBlocked();
        this.ghost.clear();
        this.cameras.main.shake(80, 0.002);
        sfx.place();
    }

    private drawGhost(type: BuildingType, cell: Coord) {
        this.ghost.clear();
        const cfg = BUILDINGS[type];
        const ok = !this.isReserved(type, cell)
            && canPlace(type, cell.x, cell.y, this.blocked, this.playerCell)
            && useGameStore.getState().money >= cfg.price;
        const a = toPixel(cell);
        const px = a.x - TILE_SIZE / 2;
        const py = a.y - TILE_SIZE / 2;
        const w = cfg.w * TILE_SIZE;
        const h = cfg.h * TILE_SIZE;
        this.ghost.fillStyle(ok ? 0x48bb78 : 0xe53e3e, 0.4);
        this.ghost.fillRect(px, py, w, h);
        this.ghost.lineStyle(2, ok ? 0x48bb78 : 0xe53e3e, 0.9);
        this.ghost.strokeRect(px, py, w, h);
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
        const body = this.add.rectangle(cx, cy, w - 2, h - 2, cfg.color, 0.92).setStrokeStyle(2, 0xffffff, 0.45);
        const icon = this.add.text(cx, cy, cfg.icon, { fontSize: Math.round(Math.min(w, h) * 0.45) + 'px' }).setOrigin(0.5);
        const bar = this.add.graphics();
        const status = this.add.text(px + w - 4, py - 6, '', { fontSize: '10px', color: '#ffd700', stroke: '#000', strokeThickness: 2 }).setOrigin(1, 1).setVisible(false);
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
        s.bar.fillRect(px + 2, py, (w - 4) * t, 4);
    }

    // ---------- эффекты ----------

    private floatText(x: number, y: number, str: string, color: string, size = 12) {
        const t = this.add.text(x, y, str, {
            fontSize: size + 'px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 3,
        }).setOrigin(0.5).setDepth(30);
        this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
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