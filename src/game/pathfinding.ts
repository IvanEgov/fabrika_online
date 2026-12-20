// Тип для квадратной сетки
interface Coord {
  x: number;
  y: number;
}

// 4 направления движения (вверх, вниз, влево, вправо)
const DIRECTIONS: Coord[] = [
  { x: 0, y: -1 },  // Вверх
  { x: 0, y: 1 },   // Вниз
  { x: -1, y: 0 },  // Ввлево
  { x: 1, y: 0 }    // Вправо
];

function coordKey(coord: Coord): string {
  return `${coord.x},${coord.y}`;
}

function distance(a: Coord, b: Coord): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); // Манхэттенское расстояние
}

function isWalkable(coord: Coord, blockedCoords: Set<string>): boolean {
  return !blockedCoords.has(coordKey(coord));
}

export function findPath(
  start: Coord,
  goal: Coord,
  blockedCoords: Set<string> = new Set()
): Coord[] {
  if (!isWalkable(start, blockedCoords) || !isWalkable(goal, blockedCoords)) {
    return [];
  }
  if (start.x === goal.x && start.y === goal.y) {
    return [start];
  }

  const openSet = new Set<string>([coordKey(start)]);
  const cameFrom = new Map<string, Coord>();
  const gScore = new Map<string, number>();
  gScore.set(coordKey(start), 0);
  const fScore = new Map<string, number>();
  fScore.set(coordKey(start), distance(start, goal));

  while (openSet.size > 0) {
    let currentKey: string | null = null;
    let lowestF = Infinity;
    for (const key of openSet) {
      const f = fScore.get(key) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentKey = key;
      }
    }
    if (currentKey === null) break;

    const [cx, cy] = currentKey.split(',').map(Number);
    const current: Coord = { x: cx, y: cy };

    if (current.x === goal.x && current.y === goal.y) {
      const path: Coord[] = [current];
      let walkKey = currentKey;
      while (cameFrom.has(walkKey)) {
        const prev = cameFrom.get(walkKey)!;
        path.unshift(prev);
        walkKey = coordKey(prev);
      }
      return path;
    }

    openSet.delete(currentKey);

    for (const dir of DIRECTIONS) {
      const neighbor: Coord = { x: current.x + dir.x, y: current.y + dir.y };
      const neighborKey = coordKey(neighbor);
      if (!isWalkable(neighbor, blockedCoords)) continue;

      const tentativeG = (gScore.get(currentKey) ?? Infinity) + 1;
      if (tentativeG < (gScore.get(neighborKey) ?? Infinity)) {
        cameFrom.set(neighborKey, current);
        gScore.set(neighborKey, tentativeG);
        fScore.set(neighborKey, tentativeG + distance(neighbor, goal));
        openSet.add(neighborKey);
      }
    }
  }
  return [];
}