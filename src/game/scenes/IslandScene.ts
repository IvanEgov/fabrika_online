import Phaser from 'phaser';
import type { Coord, ResourceNode } from '../types';
import { TILE_SIZE, MAP_RADIUS, MOVE_SPEED, RESOURCES } from '../config';
import { isOnIsland, key, toPixel, fromPixel } from '../grid';
import { findPath } from '../pathfinding';
import { generateResources } from '../resources';
import { useGameStore } from '../../state/store';

export class IslandScene extends Phaser.Scene {
    private player!: Phaser.GameObjects.Arc;
    private playerCell: Coord = { x: 0, y: 0 };
    private path: Coord[] = [];
    private busy = false;
    private blocked = new Set<string>();
    private nodeSprites = new Map<string, Phaser.GameObjects.Container>();
    private pathGfx!: Phaser.GameObjects.Graphics;
    private miningTarget: ResourceNode | null = null;

    constructor() { super('IslandScene'); }

    create() {
        this.drawIsland();
        this.pathGfx = this.add.graphics();
        this.spawnResources();

        this.player = this.add.circle(0, 0, 8, 0xff6b6b).setStrokeStyle(2, 0xffffff);
        this.player.setDepth(10);

        this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
        this.cameras.main.setZoom(0.6);

        this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
            const z = this.cameras.main.zoom * (dy > 0 ? 0.9 : 1.1);
            this.cameras.main.setZoom(Phaser.Math.Clamp(z, 0.15, 2.5));
        });

        this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
            if (this.busy) return;
            const w = this.cameras.main.getWorldPoint(p.x, p.y);
            this.walkTo(fromPixel(w.x, w.y), null);
        });
    }

    private drawIsland() {
        const g = this.add.graphics();
        const halfWidth = Math.ceil(MAP_RADIUS * Math.sqrt(3) / 2);
        for (let x = -halfWidth; x <= halfWidth; x++) {
            for (let y = -MAP_RADIUS; y <= MAP_RADIUS; y++) {
                if (!isOnIsland(x, y)) continue;
                const p = toPixel({ x, y });
                const center = x === 0 && y === 0;
                g.fillStyle(center ? 0x48bb78 : 0x4a5568, center ? 0.9 : 0.5);
                g.fillRect(p.x - TILE_SIZE / 2, p.y - TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
                g.lineStyle(1, 0x2d3748, 0.8);
                g.strokeRect(p.x - TILE_SIZE / 2, p.y - TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
            }
        }
    }

    private spawnResources() {
        for (const node of generateResources()) {
            this.blocked.add(key(node));
            const p = toPixel(node);
            const cfg = RESOURCES[node.type];
            const c = this.add.container(p.x, p.y);
            const bg = this.add.rectangle(0, 0, TILE_SIZE - 4, TILE_SIZE - 4, cfg.color, 0.9);
            const icon = this.add.text(0, 0, cfg.icon, { fontSize: '14px' }).setOrigin(0.5);
            const hit = this.add.zone(0, 0, TILE_SIZE, TILE_SIZE).setInteractive({ useHandCursor: true });
            hit.on('pointerdown', () => this.mine(node));
            c.add([bg, icon, hit]);
            this.nodeSprites.set(node.id, c);
        }
    }

    private mine(node: ResourceNode) {
        if (this.busy || node.amount <= 0) return;
        const dirs: Coord[] = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
        for (const d of dirs) {
            const spot: Coord = { x: node.x + d.x, y: node.y + d.y };
            if (isOnIsland(spot.x, spot.y) && !this.blocked.has(key(spot))) {
                this.walkTo(spot, node);
                return;
            }
        }
    }

    private walkTo(cell: Coord, thenMine: ResourceNode | null) {
        if (!isOnIsland(cell.x, cell.y) || this.blocked.has(key(cell))) return;
        const path = findPath(this.playerCell, cell, this.blocked);
        if (path.length === 0) return;
        this.miningTarget = thenMine;
        this.path = path.slice(1);
        this.busy = true;
        this.drawPath(path);
        this.step();
    }

    private step() {
        const next = this.path.shift();
        if (!next) {
            this.pathGfx.clear();
            if (this.miningTarget) this.startMining(this.miningTarget);
            else this.busy = false;
            return;
        }
        const p = toPixel(next);
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y);
        this.tweens.add({
            targets: this.player,
            x: p.x, y: p.y,
            duration: (d / MOVE_SPEED) * 1000,
            ease: 'Linear',
            onComplete: () => { this.playerCell = next; this.step(); },
        });
    }

    private startMining(node: ResourceNode) {
        const cfg = RESOURCES[node.type];
        this.tweens.add({
            targets: this.player, scale: 0.7, duration: 200, yoyo: true,
            repeat: Math.max(0, Math.floor(cfg.mineMs / 400) - 1),
        });
        this.time.delayedCall(cfg.mineMs, () => {
            node.amount--;
            useGameStore.getState().addResource(node.type, 1); // Phaser -> стор -> React
            if (node.amount <= 0) {
                this.blocked.delete(key(node));
                const sprite = this.nodeSprites.get(node.id);
                if (sprite) { sprite.destroy(); this.nodeSprites.delete(node.id); }
            }
            this.miningTarget = null;
            this.busy = false;
        });
    }

    private drawPath(path: Coord[]) {
        this.pathGfx.clear();
        this.pathGfx.fillStyle(0xffd700, 0.6);
        for (const c of path) {
            const p = toPixel(c);
            this.pathGfx.fillCircle(p.x, p.y, 4);
        }
    }
}