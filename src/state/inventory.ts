import { useGameStore } from './store';
import type { ItemType } from '../game/types';

/** Сколько единиц товара есть в рюкзаке и на всех складах. */
export function countItem(item: ItemType): number {
    const s = useGameStore.getState();
    let n = s.inventory[item] ?? 0;
    for (const b of s.buildings) {
        if (!b.slots) continue;
        for (const sl of b.slots) if (sl.item === item) n += sl.n;
    }
    return n;
}

/** Списывает товар: сначала рюкзак, затем склады. Возвращает false, если не хватило. */
export function consumeItem(item: ItemType, n: number): boolean {
    if (n <= 0) return true;
    const s = useGameStore.getState();
    if (countItem(item) < n) return false;

    const inventory = { ...s.inventory };
    const buildings = s.buildings.map((b) => ({
        ...b,
        slots: b.slots ? b.slots.map((x) => ({ ...x })) : undefined,
    }));

    let need = n;
    const fromInv = Math.min(inventory[item] ?? 0, need);
    inventory[item] = (inventory[item] ?? 0) - fromInv;
    need -= fromInv;

    if (need > 0) {
        for (const b of buildings) {
            if (need <= 0) break;
            if (!b.slots) continue;
            for (const sl of b.slots) {
                if (need <= 0) break;
                if (sl.item !== item || sl.n <= 0) continue;
                const take = Math.min(sl.n, need);
                sl.n -= take;
                need -= take;
                if (sl.n === 0) sl.item = null;
            }
        }
    }

    useGameStore.setState({ inventory, buildings });
    return true;
}