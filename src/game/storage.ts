import type { Building, BuildingType, ItemType, StoreSlot } from './types';
import { STORAGE, SLOT_CAP, ALL_ITEMS } from './config';

export function isStorage(t: BuildingType): boolean {
    return STORAGE[t] !== undefined;
}

export function slotCount(t: BuildingType): number {
    return STORAGE[t]?.slots ?? 0;
}

/** Ёмкость батареи, которую хранилище добавляет острову, в Вт·ч. */
export function storageBattery(t: BuildingType): number {
    return STORAGE[t]?.battery ?? 0;
}

/** Совместимость со старыми вызовами: то же значение, что storageBattery. */
export function storageEnergy(t: BuildingType): number {
    return STORAGE[t]?.battery ?? 0;
}

export function emptySlots(t: BuildingType): StoreSlot[] {
    return Array.from({ length: slotCount(t) }, () => ({ filter: null, item: null, n: 0 }));
}

export function slotsOf(b: Building): StoreSlot[] {
    return b.slots ?? emptySlots(b.type);
}

export function slotRoom(s: StoreSlot, item: ItemType, cap: number = SLOT_CAP): number {
    if (s.filter && s.filter !== item) return 0;
    if (s.n > 0 && s.item && s.item !== item) return 0;
    return Math.max(0, cap - s.n);
}

export function storeAccepts(slots: StoreSlot[], item: ItemType, cap: number = SLOT_CAP): boolean {
    return slots.some((s) => slotRoom(s, item, cap) > 0);
}

export function storeAdd(
    slots: StoreSlot[],
    item: ItemType,
    n: number,
    cap: number = SLOT_CAP,
): { slots: StoreSlot[]; accepted: number } {
    const out = slots.map((s) => ({ ...s }));
    let left = n;
    for (const s of out) {
        if (left <= 0) break;
        const room = slotRoom(s, item, cap);
        if (room <= 0) continue;
        const take = Math.min(room, left);
        s.item = item;
        s.n += take;
        left -= take;
    }
    return { slots: out, accepted: n - left };
}

export function storeTake(
    slots: StoreSlot[],
    n: number,
    prefer?: ItemType | null,
): { slots: StoreSlot[]; item: ItemType; n: number } | null {
    const out = slots.map((s) => ({ ...s }));
    const order = prefer
        ? out.filter((s) => s.n > 0 && s.item === prefer)
        : out.filter((s) => s.n > 0).sort((a, b) => b.n - a.n);
    const first = order[0];
    if (!first || !first.item) return null;
    const item = first.item;
    let left = n;
    for (const s of out) {
        if (left <= 0) break;
        if (s.n <= 0 || s.item !== item) continue;
        const take = Math.min(s.n, left);
        s.n -= take;
        left -= take;
        if (s.n === 0) s.item = null;
    }
    return { slots: out, item, n: n - left };
}

export function storedTotal(buildings: Building[]): Record<ItemType, number> {
    const total = {} as Record<ItemType, number>;
    for (const it of ALL_ITEMS) total[it] = 0;
    for (const b of buildings) {
        if (!isStorage(b.type)) continue;
        for (const s of slotsOf(b)) if (s.item && s.n > 0) total[s.item] += s.n;
    }
    return total;
}

export function storedSum(b: Building): number {
    return slotsOf(b).reduce((a, s) => a + s.n, 0);
}

export function storedCap(b: Building, cap: number = SLOT_CAP): number {
    return slotCount(b.type) * cap;
}