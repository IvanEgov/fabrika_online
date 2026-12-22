import Phaser from 'phaser';
import { BUILDINGS, RESOURCES } from './config';
import type { BuildingType, ResourceType } from './types';

export const SPIN_DETAIL: Partial<Record<BuildingType, string>> = {
    sawmill: 'detail_saw',
    windmill: 'detail_blades',
    water_wheel: 'detail_wheel',
    steam_engine: 'detail_gear',
    generator: 'detail_gear',
    steel_mill: 'detail_gear',
    car_factory: 'detail_gear',
    electronics_factory: 'detail_gear',
    plane_factory: 'detail_gear',
};

export const PULSE_DETAIL: Partial<Record<BuildingType, string>> = {
    furnace: 'detail_flame',
    megafurnace: 'detail_flame',
    smelter: 'detail_flame',
    glassworks: 'detail_flame',
    bakery: 'detail_flame',
    lab: 'detail_core',
    chemical_plant: 'detail_core',
    nanotech_lab: 'detail_core',
    ai_core: 'detail_core',
    data_center: 'detail_core',
    fusion_reactor: 'detail_core',
    nuclear_plant: 'detail_core',
    solar_panel: 'detail_core',
    shield_generator: 'detail_core',
};

export const SMOKE_TYPES: BuildingType[] = [
    'furnace', 'smelter', 'megafurnace', 'glassworks', 'steel_mill', 'chemical_plant', 'bakery',
];

function gfx(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
    return scene.make.graphics({ x: 0, y: 0 }, false);
}

export function generateAllTextures(scene: Phaser.Scene): void {
    if (scene.textures.exists('player_idle')) return;
    generatePlayer(scene);
    generateRobots(scene);
    generateResources(scene);
    generateBuildings(scene);
    generateDetails(scene);
    generateParticles(scene);
}

function drawHead(g: Phaser.GameObjects.Graphics): void {
    g.fillStyle(0xffd8a8, 1);
    g.fillRect(11, 5, 10, 9);
    g.fillStyle(0x5c3317, 1);
    g.fillRect(10, 3, 12, 3);
    g.fillRect(10, 3, 2, 5);
    g.fillRect(20, 3, 2, 5);
    g.fillStyle(0x1a1a1a, 1);
    g.fillRect(13, 8, 2, 2);
    g.fillRect(17, 8, 2, 2);
    g.fillStyle(0x8b3a3a, 1);
    g.fillRect(14, 11, 4, 1);
}

function generatePlayer(scene: Phaser.Scene): void {
    const g = gfx(scene);
    const S = 32;

    const base = (leftLeg: number, rightLeg: number, armL: number, armR: number) => {
        g.clear();
        g.fillStyle(0x000000, 0.28);
        g.fillEllipse(16, 29, 18, 6);
        g.fillStyle(0x3f2d1e, 1);
        g.fillRect(leftLeg, 22, 4, 6);
        g.fillRect(rightLeg, 22, 4, 6);
        g.fillStyle(0x2b1d12, 1);
        g.fillRect(leftLeg, 27, 4, 1);
        g.fillRect(rightLeg, 27, 4, 1);
        g.fillStyle(0xff6b6b, 1);
        g.fillRect(9, 13, 14, 10);
        g.fillStyle(0xe05555, 1);
        g.fillRect(9, 20, 14, 3);
        g.fillStyle(0xffd700, 1);
        g.fillRect(15, 13, 2, 10);
        g.fillStyle(0xff8787, 1);
        g.fillRect(6, armL, 4, 8);
        g.fillRect(22, armR, 4, 8);
        drawHead(g);
    };

    base(11, 17, 14, 14);
    g.generateTexture('player_idle', S, S);

    base(9, 19, 13, 16);
    g.generateTexture('player_walk1', S, S);

    base(13, 17, 16, 13);
    g.generateTexture('player_walk2', S, S);

    g.clear();
    g.fillStyle(0x000000, 0.28);
    g.fillEllipse(16, 29, 18, 6);
    g.fillStyle(0x3f2d1e, 1);
    g.fillRect(10, 22, 4, 6);
    g.fillRect(18, 22, 4, 6);
    g.fillStyle(0xff6b6b, 1);
    g.fillRect(9, 13, 14, 10);
    g.fillStyle(0xe05555, 1);
    g.fillRect(9, 20, 14, 3);
    g.fillStyle(0xffd700, 1);
    g.fillRect(15, 13, 2, 10);
    g.fillStyle(0xff8787, 1);
    g.fillRect(6, 15, 4, 7);
    g.fillRect(22, 7, 4, 9);
    g.fillStyle(0x8b5a2b, 1);
    g.fillRect(25, 3, 2, 9);
    g.fillStyle(0xb8c4d0, 1);
    g.fillRect(22, 1, 8, 3);
    g.fillStyle(0xe8f0f8, 1);
    g.fillRect(22, 1, 3, 1);
    drawHead(g);
    g.generateTexture('player_attack', S, S);

    g.destroy();

    if (!scene.anims.exists('player_idle_anim')) {
        scene.anims.create({
            key: 'player_idle_anim',
            frames: [{ key: 'player_idle' }],
            frameRate: 1,
            repeat: -1,
        });
    }
    if (!scene.anims.exists('player_walk')) {
        scene.anims.create({
            key: 'player_walk',
            frames: [
                { key: 'player_walk1' },
                { key: 'player_idle' },
                { key: 'player_walk2' },
                { key: 'player_idle' },
            ],
            frameRate: 8,
            repeat: -1,
        });
    }
}

function generateRobots(scene: Phaser.Scene): void {
    const g = gfx(scene);
    const S = 24;

    const chassis = (body: number, dark: number, eye: number, eyeHi: number) => {
        g.clear();
        g.fillStyle(0x000000, 0.28);
        g.fillEllipse(12, 22, 15, 4);
        g.fillStyle(0x22262c, 1);
        g.fillRect(4, 18, 5, 3);
        g.fillRect(15, 18, 5, 3);
        g.fillStyle(0x3a4048, 1);
        g.fillRect(5, 19, 3, 1);
        g.fillRect(16, 19, 3, 1);
        g.fillStyle(body, 1);
        g.fillRect(5, 8, 14, 11);
        g.fillStyle(dark, 1);
        g.fillRect(5, 8, 14, 2);
        g.fillRect(5, 17, 14, 2);
        g.fillStyle(0x4a5568, 1);
        g.fillRect(7, 2, 10, 7);
        g.fillStyle(0x2d3748, 1);
        g.fillRect(7, 2, 10, 1);
        g.fillStyle(eye, 1);
        g.fillRect(8, 4, 8, 2);
        g.fillStyle(eyeHi, 1);
        g.fillRect(9, 4, 2, 1);
        g.fillRect(13, 4, 2, 1);
        g.fillStyle(0x9aa5b1, 1);
        g.fillRect(11, 0, 2, 2);
    };

    chassis(0x9b2c2c, 0x6b1d1d, 0xff5a5a, 0xffc9c9);
    g.fillStyle(0x8a94a0, 1);
    g.fillRect(19, 11, 3, 2);
    g.fillStyle(0xc8d2dc, 1);
    g.fillRect(21, 9, 2, 6);
    g.fillStyle(0xff8a8a, 1);
    g.fillRect(6, 12, 2, 2);
    g.generateTexture('robot_breaker', S, S);

    chassis(0x2c5282, 0x1e3a5f, 0x63b3ed, 0xd6ecff);
    g.fillStyle(0x8b5a2b, 1);
    g.fillRect(1, 9, 4, 8);
    g.fillStyle(0x5c3317, 1);
    g.fillRect(1, 9, 4, 1);
    g.fillRect(1, 13, 4, 1);
    g.fillStyle(0x7ef0b2, 1);
    g.fillRect(16, 12, 2, 2);
    g.generateTexture('robot_hauler', S, S);

    g.destroy();
}

function generateResources(scene: Phaser.Scene): void {
    const g = gfx(scene);
    const S = 28;

    const draw: Record<ResourceType, () => void> = {
        wood: () => {
            g.fillStyle(0x000000, 0.22); g.fillEllipse(14, 26, 16, 4);
            g.fillStyle(0x5c3317, 1); g.fillRect(12, 17, 4, 9);
            g.fillStyle(0x3f2410, 1); g.fillRect(12, 17, 1, 9);
            g.fillStyle(0x1f6b2a, 1); g.fillCircle(14, 12, 9);
            g.fillStyle(0x2d8a3a, 1); g.fillCircle(10, 10, 5); g.fillCircle(18, 11, 5);
            g.fillStyle(0x3fa84c, 1); g.fillCircle(14, 7, 5); g.fillCircle(11, 8, 2);
        },
        stone: () => {
            g.fillStyle(0x000000, 0.22); g.fillEllipse(14, 26, 18, 4);
            g.fillStyle(0x5f6670, 1); g.fillRect(4, 15, 20, 10);
            g.fillStyle(0x7c848e, 1); g.fillRect(6, 10, 16, 9);
            g.fillStyle(0x99a2ac, 1); g.fillRect(9, 7, 11, 7);
            g.fillStyle(0xc3ccd6, 1); g.fillRect(10, 8, 4, 2);
            g.fillStyle(0x4a5158, 1); g.fillRect(6, 22, 16, 2);
        },
        iron: () => {
            g.fillStyle(0x000000, 0.22); g.fillEllipse(14, 26, 18, 4);
            g.fillStyle(0x333f4e, 1); g.fillRect(4, 15, 20, 10);
            g.fillStyle(0x455365, 1); g.fillRect(6, 10, 16, 9);
            g.fillStyle(0x576779, 1); g.fillRect(9, 7, 11, 7);
            g.fillStyle(0x9fd8ff, 1); g.fillRect(11, 10, 2, 2); g.fillRect(16, 13, 2, 2);
            g.fillStyle(0xd6ecff, 1); g.fillRect(13, 17, 2, 2); g.fillRect(18, 9, 1, 1);
        },
        food: () => {
            g.fillStyle(0x000000, 0.22); g.fillEllipse(14, 26, 16, 4);
            g.fillStyle(0x5c3317, 1); g.fillRect(12, 17, 4, 9);
            g.fillStyle(0x1f6b2a, 1); g.fillCircle(14, 12, 9);
            g.fillStyle(0x2d8a3a, 1); g.fillCircle(11, 10, 5); g.fillCircle(17, 11, 5);
            g.fillStyle(0xe23b3b, 1); g.fillCircle(10, 12, 2); g.fillCircle(17, 10, 2); g.fillCircle(14, 16, 2);
            g.fillStyle(0xff8a8a, 1); g.fillRect(9, 11, 1, 1); g.fillRect(16, 9, 1, 1);
        },
        water: () => {
            g.fillStyle(0x1b3a5c, 1); g.fillEllipse(14, 18, 22, 10);
            g.fillStyle(0x2c5282, 1); g.fillEllipse(14, 17, 18, 8);
            g.fillStyle(0x4299e1, 1); g.fillEllipse(14, 16, 13, 5);
            g.fillStyle(0x9fd8ff, 1); g.fillEllipse(11, 15, 4, 1);
            g.fillStyle(0xd6ecff, 1); g.fillCircle(18, 14, 1);
            g.fillStyle(0x6b7280, 1); g.fillRect(3, 20, 4, 3); g.fillRect(21, 20, 4, 3);
        },
        animal: () => {
            g.fillStyle(0x000000, 0.22); g.fillEllipse(14, 25, 16, 4);
            g.fillStyle(0xc9a476, 1); g.fillEllipse(15, 18, 14, 9);
            g.fillStyle(0xdeb887, 1); g.fillCircle(10, 14, 5);
            g.fillRect(7, 5, 3, 7); g.fillRect(11, 5, 3, 7);
            g.fillStyle(0xffb3b3, 1); g.fillRect(8, 6, 1, 5); g.fillRect(12, 6, 1, 5);
            g.fillStyle(0x1a1a1a, 1); g.fillRect(8, 13, 2, 2);
            g.fillStyle(0x8b3a3a, 1); g.fillRect(6, 15, 2, 1);
            g.fillStyle(0xffffff, 1); g.fillCircle(21, 18, 3);
        },
    };

    for (const t of Object.keys(RESOURCES) as ResourceType[]) {
        g.clear();
        draw[t]();
        g.generateTexture('resource_' + t, S, S);
    }
    g.destroy();
}

function drawStatics(g: Phaser.GameObjects.Graphics, type: BuildingType, w: number, h: number): void {
    const cx = Math.round(w / 2);
    const cy = Math.round(h / 2);

    const chimney = (x: number) => {
        g.fillStyle(0x2b3038, 1);
        g.fillRect(x, 3, 6, Math.max(6, Math.round(h * 0.32)));
        g.fillStyle(0x454c56, 1);
        g.fillRect(x, 3, 6, 2);
    };
    const crates = () => {
        g.fillStyle(0x8b5a2b, 1);
        g.fillRect(4, h - 13, 8, 8);
        g.fillRect(w - 14, h - 13, 8, 8);
        g.lineStyle(1, 0x4a2f14, 0.9);
        g.strokeRect(4, h - 13, 8, 8);
        g.strokeRect(w - 14, h - 13, 8, 8);
        g.fillStyle(0x5c3317, 1);
        g.fillRect(4, h - 10, 8, 1);
        g.fillRect(w - 14, h - 10, 8, 1);
    };
    const windows = (n: number) => {
        g.fillStyle(0x9fd8ff, 0.75);
        for (let i = 0; i < n; i++) g.fillRect(6 + i * 9, 8, 5, 5);
    };
    const stripes = () => {
        g.fillStyle(0x000000, 0.14);
        for (let i = 0; i < Math.floor(w / 8); i++) g.fillRect(3 + i * 8, h - 9, 4, 5);
    };

    switch (type) {
        case 'furnace':
        case 'megafurnace':
        case 'smelter':
        case 'steel_mill':
            chimney(w - 12);
            if (w > 50) chimney(6);
            g.fillStyle(0x1a1a1a, 1);
            g.fillRect(cx - 9, h - 16, 18, 12);
            stripes();
            break;
        case 'sawmill':
            g.fillStyle(0x5c3317, 1);
            g.fillRect(4, h - 12, w - 10, 6);
            g.fillStyle(0x8b5a2b, 1);
            g.fillRect(6, h - 11, 6, 4);
            g.fillRect(w - 16, h - 11, 6, 4);
            break;
        case 'glassworks':
            chimney(w - 12);
            g.fillStyle(0x4fd1c5, 0.35);
            g.fillCircle(cx, cy - 2, Math.min(w, h) / 3.2);
            g.lineStyle(2, 0x9ff5ec, 0.7);
            g.strokeCircle(cx, cy - 2, Math.min(w, h) / 3.2);
            break;
        case 'bakery':
            chimney(w - 11);
            g.fillStyle(0x1a1a1a, 1);
            g.fillRect(cx - 7, h - 14, 14, 10);
            break;
        case 'workshop':
        case 'car_factory':
        case 'plane_factory':
        case 'electronics_factory':
            windows(Math.max(1, Math.floor((w - 12) / 9)));
            stripes();
            break;
        case 'lab':
        case 'chemical_plant':
        case 'nanotech_lab':
            g.fillStyle(0x2b3038, 1);
            g.fillRect(6, 4, 5, 10);
            g.fillRect(w - 13, 4, 5, 10);
            windows(Math.max(1, Math.floor((w - 22) / 9)));
            break;
        case 'store1':
        case 'warehouse':
        case 'store9':
        case 'silo':
        case 'tank_farm':
        case 'mega_warehouse':
            crates();
            g.fillStyle(0x000000, 0.18);
            g.fillRect(4, cy - 2, w - 10, 2);
            break;
        case 'windmill':
            g.fillStyle(0xe2e8f0, 1);
            g.fillRect(cx - 4, cy, 8, Math.max(4, h - cy - 3));
            break;
        case 'water_wheel':
            g.fillStyle(0x2c5282, 1);
            g.fillRect(3, h - 10, w - 8, 7);
            g.fillStyle(0x4299e1, 1);
            g.fillRect(5, h - 9, w - 12, 3);
            break;
        case 'steam_engine':
        case 'generator':
            chimney(w - 12);
            g.fillStyle(0x2b3038, 1);
            g.fillRect(5, cy + 2, w - 12, 6);
            break;
        case 'solar_panel': {
            g.fillStyle(0x1b3a5c, 1);
            g.fillRect(4, 5, w - 10, h - 12);
            g.lineStyle(1, 0x63b3ed, 0.6);
            const rows = 4;
            for (let i = 1; i < rows; i++) {
                const yy = 5 + i * ((h - 12) / rows);
                g.lineBetween(4, yy, w - 6, yy);
            }
            break;
        }
        case 'nuclear_plant':
        case 'fusion_reactor':
            g.fillStyle(0x2b3038, 1);
            g.fillRect(6, 4, 8, h - 10);
            g.fillRect(w - 16, 4, 8, h - 10);
            break;
        case 'library':
        case 'university':
        case 'observatory':
        case 'data_center':
        case 'ai_core':
            windows(Math.max(1, Math.floor((w - 12) / 9)));
            g.fillStyle(0xffffff, 0.5);
            g.fillRect(cx - 7, cy + 2, 14, 8);
            g.fillStyle(0x2d3748, 1);
            g.fillRect(cx - 6, cy + 4, 12, 1);
            g.fillRect(cx - 6, cy + 6, 12, 1);
            g.fillRect(cx - 6, cy + 8, 12, 1);
            break;
        case 'wall':
        case 'tower':
        case 'barracks':
        case 'bunker':
        case 'shield_generator':
            g.fillStyle(0x22262c, 1);
            for (let i = 0; i < Math.max(2, Math.floor(w / 10)); i++) g.fillRect(4 + i * 9, 2, 5, 7);
            g.fillStyle(0x000000, 0.35);
            g.fillRect(cx - 2, cy, 4, 7);
            break;
        case 'fountain':
            g.fillStyle(0x2c5282, 1);
            g.fillEllipse(cx, h - 8, w - 10, 8);
            g.fillStyle(0x63b3ed, 1);
            g.fillEllipse(cx, h - 9, Math.max(4, w - 16), 5);
            break;
        case 'garden':
            g.fillStyle(0x2d8a3a, 1);
            g.fillRect(3, 3, w - 8, h - 8);
            g.fillStyle(0xff5ea8, 1);
            g.fillCircle(cx - 5, cy - 3, 3);
            g.fillCircle(cx + 5, cy + 3, 3);
            g.fillStyle(0xffd700, 1);
            g.fillCircle(cx + 4, cy - 5, 2);
            break;
        case 'statue':
            g.fillStyle(0x9aa5b1, 1);
            g.fillRect(cx - 5, cy - 8, 10, 14);
            g.fillStyle(0xc3ccd6, 1);
            g.fillCircle(cx, cy - 10, 4);
            g.fillStyle(0x5f6670, 1);
            g.fillRect(cx - 8, h - 8, 16, 5);
            break;
        case 'lamp':
            g.fillStyle(0x2b3038, 1);
            g.fillRect(cx - 1, cy - 2, 3, Math.max(3, h - cy));
            g.fillStyle(0xffd700, 1);
            g.fillCircle(cx, cy - 5, 4);
            break;
        case 'market_stall':
        case 'bank':
            g.fillStyle(0xffd700, 1);
            g.fillCircle(cx, cy, Math.min(w, h) / 4);
            g.fillStyle(0x8b6914, 1);
            g.fillRect(cx - 1, cy - 5, 2, 10);
            stripes();
            break;
        case 'spaceport':
            g.fillStyle(0x22262c, 1);
            g.fillCircle(cx, cy, Math.min(w, h) / 3);
            g.lineStyle(2, 0xb794f4, 0.8);
            g.strokeCircle(cx, cy, Math.min(w, h) / 3);
            g.fillStyle(0xe2e8f0, 1);
            g.fillRect(cx - 3, cy - 14, 6, 20);
            g.fillStyle(0xff5a5a, 1);
            g.fillTriangle(cx - 3, cy - 14, cx + 3, cy - 14, cx, cy - 20);
            break;
        default:
            windows(Math.max(1, Math.floor((w - 12) / 9)));
            break;
    }
}

function generateBuildings(scene: Phaser.Scene): void {
    const g = gfx(scene);

    for (const type of Object.keys(BUILDINGS) as BuildingType[]) {
        const cfg = BUILDINGS[type];
        const w = Math.max(20, cfg.w * 20);
        const h = Math.max(20, cfg.h * 20);
        g.clear();

        g.fillStyle(0x000000, 0.3);
        g.fillRect(3, 4, w - 4, h - 4);
        g.fillStyle(cfg.color, 1);
        g.fillRect(1, 1, w - 3, h - 3);
        g.fillStyle(0xffffff, 0.16);
        g.fillRect(1, 1, w - 3, Math.max(3, Math.round(h * 0.16)));
        g.fillStyle(0x000000, 0.22);
        g.fillRect(1, h - Math.max(4, Math.round(h * 0.2)), w - 3, Math.max(3, Math.round(h * 0.18)));
        g.lineStyle(2, 0x0b1220, 0.85);
        g.strokeRect(1, 1, w - 3, h - 3);
        g.lineStyle(1, 0xffffff, 0.22);
        g.strokeRect(3, 3, w - 7, h - 7);

        drawStatics(g, type, w, h);
        g.generateTexture('building_' + type, w, h);
    }
    g.destroy();
}

function generateDetails(scene: Phaser.Scene): void {
    const g = gfx(scene);

    g.clear();
    g.fillStyle(0xc8d2dc, 1);
    g.fillCircle(13, 13, 11);
    g.fillStyle(0x5f6670, 1);
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        g.fillTriangle(
            13 + Math.cos(a) * 13, 13 + Math.sin(a) * 13,
            13 + Math.cos(a + 0.28) * 9, 13 + Math.sin(a + 0.28) * 9,
            13 + Math.cos(a - 0.28) * 9, 13 + Math.sin(a - 0.28) * 9,
        );
    }
    g.fillStyle(0x8a94a0, 1);
    g.fillCircle(13, 13, 4);
    g.generateTexture('detail_saw', 26, 26);

    g.clear();
    g.fillStyle(0xf0f4f8, 1);
    for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        g.fillTriangle(
            18, 18,
            18 + Math.cos(a) * 17, 18 + Math.sin(a) * 17,
            18 + Math.cos(a + 0.42) * 12, 18 + Math.sin(a + 0.42) * 12,
        );
    }
    g.fillStyle(0x8a94a0, 1);
    g.fillCircle(18, 18, 3);
    g.generateTexture('detail_blades', 36, 36);

    g.clear();
    g.lineStyle(3, 0x8b5a2b, 1);
    g.strokeCircle(15, 15, 12);
    g.fillStyle(0x5c3317, 1);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillRect(15 + Math.cos(a) * 11 - 2, 15 + Math.sin(a) * 11 - 2, 5, 5);
    }
    g.fillStyle(0x8b5a2b, 1);
    g.fillCircle(15, 15, 3);
    g.generateTexture('detail_wheel', 30, 30);

    g.clear();
    g.fillStyle(0xb8c4d0, 1);
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.fillRect(12 + Math.cos(a) * 9 - 2, 12 + Math.sin(a) * 9 - 2, 5, 5);
    }
    g.fillCircle(12, 12, 8);
    g.fillStyle(0x5f6670, 1);
    g.fillCircle(12, 12, 3);
    g.generateTexture('detail_gear', 24, 24);

    g.clear();
    g.fillStyle(0xff4d2e, 0.95);
    g.fillTriangle(9, 1, 17, 17, 1, 17);
    g.fillStyle(0xff9a2e, 0.95);
    g.fillTriangle(9, 5, 14, 17, 4, 17);
    g.fillStyle(0xffe066, 1);
    g.fillTriangle(9, 9, 12, 17, 6, 17);
    g.generateTexture('detail_flame', 18, 18);

    g.clear();
    g.fillStyle(0x7ef0b2, 0.28);
    g.fillCircle(10, 10, 10);
    g.fillStyle(0x7ef0b2, 0.6);
    g.fillCircle(10, 10, 6);
    g.fillStyle(0xeafff5, 1);
    g.fillCircle(10, 10, 3);
    g.generateTexture('detail_core', 20, 20);

    g.destroy();
}

function generateParticles(scene: Phaser.Scene): void {
    const g = gfx(scene);

    g.clear();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture('spark', 8, 8);

    g.clear();
    g.fillStyle(0x9aa5b1, 0.55);
    g.fillCircle(7, 7, 7);
    g.fillStyle(0xc3ccd6, 0.35);
    g.fillCircle(6, 6, 4);
    g.generateTexture('smoke', 14, 14);

    g.clear();
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(16, 16, 15);
    g.fillStyle(0xffffff, 0.28);
    g.fillCircle(16, 16, 11);
    g.generateTexture('glow', 32, 32);

    g.destroy();
}