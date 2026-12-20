import Phaser from 'phaser';
import { findPath } from '../pathfinding';

interface Coord {
  x: number;
  y: number;
}

export class HexGridScene extends Phaser.Scene {
  private tileSize: number = 20;
  private mapRadius: number = 32; // Расстояние от центра до вершины
  
  private character!: Phaser.GameObjects.Graphics;
  private characterCoord: Coord = { x: 0, y: 0 };
  
  private currentPath: Coord[] = [];
  private isMoving: boolean = false;
  private moveSpeed: number = 200;
  
  private pathGraphics!: Phaser.GameObjects.Graphics;
  private gridGraphics!: Phaser.GameObjects.Graphics;
  
  private blockedCoords: Set<string> = new Set();

  constructor() {
    super({ key: 'HexGridScene' });
  }

  create() {
    this.pathGraphics = this.add.graphics();
    this.gridGraphics = this.add.graphics();
    
    this.drawIsland();
    this.createCharacter();
    this.setupCamera();
    
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.handlePointerClick(pointer);
    });

    this.add.text(10, 10, '🏝️ Остров-гексаграмма (Радиус: 32) | Клик = идти | Колесико = Зум', {
      fontSize: '14px',
      color: '#ffffff',
      backgroundColor: '#000000',
      padding: { x: 8, y: 4 }
    }).setScrollFactor(0);
  }

  // ПРАВИЛЬНАЯ формула для pointy-top шестиугольника
  private isInsideHexagon(x: number, y: number): boolean {
    const R = this.mapRadius;
    const absX = Math.abs(x);
    const absY = Math.abs(y);
    
    // Pointy-top шестиугольник состоит из:
    // 1. Центрального прямоугольника (высота = R, ширина = R*√3)
    // 2. Двух треугольников сверху и снизу
    
    const halfWidth = R * Math.sqrt(3) / 2; // Половина ширины шестиугольника
    
    // Центральная часть (прямоугольник)
    if (absY <= R / 2) {
      return absX <= halfWidth;
    }
    // Верхняя и нижняя части (треугольники)
    else {
      // Линейная интерполяция: чем ближе к вершине, тем уже
      const remainingHeight = R - absY;
      const maxX = remainingHeight * Math.sqrt(3);
      return absX <= maxX;
    }
  }

  private drawIsland() {
    this.gridGraphics.clear();
    this.gridGraphics.lineStyle(1, 0x2d3748, 0.8);
    
    const halfWidth = this.mapRadius * Math.sqrt(3) / 2;
    
    // Рисуем квадратные клетки внутри шестиугольника
    for (let x = -Math.ceil(halfWidth); x <= Math.ceil(halfWidth); x++) {
      for (let y = -this.mapRadius; y <= this.mapRadius; y++) {
        if (!this.isInsideHexagon(x, y)) continue;
        
        const pixel = this.coordToPixel(x, y);
        
        // Центральный квадрат (спавн)
        if (x === 0 && y === 0) {
          this.gridGraphics.fillStyle(0x48bb78, 0.9);
        } else {
          const distance = Math.sqrt(x * x + y * y);
          const maxDistance = this.mapRadius;
          const alpha = 0.7 - (distance / maxDistance) * 0.4;
          this.gridGraphics.fillStyle(0x4a5568, alpha);
        }
        
        this.gridGraphics.fillRect(
          pixel.x - this.tileSize / 2,
          pixel.y - this.tileSize / 2,
          this.tileSize,
          this.tileSize
        );
        this.gridGraphics.strokeRect(
          pixel.x - this.tileSize / 2,
          pixel.y - this.tileSize / 2,
          this.tileSize,
          this.tileSize
        );
      }
    }
  }

  private createCharacter() {
    this.character = this.add.graphics();
    this.drawCharacter();
    const startPos = this.coordToPixel(this.characterCoord.x, this.characterCoord.y);
    this.character.setPosition(startPos.x, startPos.y);
  }

  private drawCharacter() {
    this.character.clear();
    this.character.fillStyle(0xff6b6b, 1);
    this.character.fillCircle(0, 0, 8);
    this.character.lineStyle(2, 0xffffff, 1);
    this.character.strokeCircle(0, 0, 8);
    
    this.character.fillStyle(0xffffff, 1);
    this.character.fillCircle(3, -2, 2);
    this.character.fillCircle(3, 2, 2);
    this.character.fillStyle(0x000000, 1);
    this.character.fillCircle(3.5, -2, 1);
    this.character.fillCircle(3.5, 2, 1);
  }

  private setupCamera() {
    this.cameras.main.startFollow(this.character, true, 0.1, 0.1);
    this.cameras.main.setZoom(0.35);
    
    this.input.on('wheel', (_pointer: Phaser.Input.Pointer, _gos: any, _dx: number, dy: number) => {
      const zoom = this.cameras.main.zoom;
      const newZoom = dy > 0 ? zoom * 0.9 : zoom * 1.1;
      this.cameras.main.setZoom(Phaser.Math.Clamp(newZoom, 0.15, 2.0));
    });
  }

  private handlePointerClick(pointer: Phaser.Input.Pointer) {
    if (this.isMoving) return;

    const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const targetCoord = this.pixelToCoord(worldPoint.x, worldPoint.y);

    if (!this.isInsideHexagon(targetCoord.x, targetCoord.y)) {
      console.log('Клик за пределами острова!');
      return;
    }
    if (targetCoord.x === this.characterCoord.x && targetCoord.y === this.characterCoord.y) return;

    const path = findPath(this.characterCoord, targetCoord, this.blockedCoords);
    if (path.length === 0) {
      console.log('Путь не найден!');
      return;
    }

    this.startMovement(path);
  }

  private startMovement(path: Coord[]) {
    this.currentPath = path;
    this.isMoving = true;
    this.drawPath(path);
    this.moveToNextCoord();
  }

  private moveToNextCoord() {
    if (this.currentPath.length <= 1) {
      this.isMoving = false;
      this.pathGraphics.clear();
      return;
    }

    this.currentPath.shift();
    const nextCoord = this.currentPath[0];
    const targetPixel = this.coordToPixel(nextCoord.x, nextCoord.y);
    
    const currentPixel = { x: this.character.x, y: this.character.y };
    const distance = Phaser.Math.Distance.Between(currentPixel.x, currentPixel.y, targetPixel.x, targetPixel.y);
    const duration = (distance / this.moveSpeed) * 1000;

    const angle = Math.atan2(targetPixel.y - currentPixel.y, targetPixel.x - currentPixel.x);
    this.character.setRotation(angle);

    this.tweens.add({
      targets: this.character,
      x: targetPixel.x,
      y: targetPixel.y,
      duration: duration,
      ease: 'Linear',
      onComplete: () => {
        this.characterCoord = nextCoord;
        this.moveToNextCoord();
      }
    });
  }

  private drawPath(path: Coord[]) {
    this.pathGraphics.clear();
    this.pathGraphics.fillStyle(0xffd700, 0.6);
    for (const coord of path) {
      const pixel = this.coordToPixel(coord.x, coord.y);
      this.pathGraphics.fillCircle(pixel.x, pixel.y, 4);
    }
  }

  private coordToPixel(x: number, y: number): { x: number; y: number } {
    return {
      x: x * this.tileSize,
      y: y * this.tileSize
    };
  }

  private pixelToCoord(x: number, y: number): Coord {
    return {
      x: Math.round(x / this.tileSize),
      y: Math.round(y / this.tileSize)
    };
  }
}