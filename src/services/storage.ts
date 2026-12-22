import {
    doc,
    setDoc,
    getDoc,
    collection,
    query,
    where,
    getDocs,
    orderBy,
    limit,
    serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { useGameStore } from '../state/store';

export interface SaveMeta {
    id: string;
    name: string;
    level: number;
    money: number;
    islandRadius: number;
    updatedAt: Date | null;
}

const collectionName = 'saves';

/** Убирает все undefined из объекта рекурсивно */
function sanitizeForFirestore(obj: any): any {
    if (obj === null || obj === undefined) return null;
    if (typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(sanitizeForFirestore);

    const result: any = {};
    for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
            const value = obj[key];
            if (value !== undefined) {
                result[key] = sanitizeForFirestore(value);
            }
        }
    }
    return result;
}

/** Сохраняет текущее состояние игры */
export async function saveGame(userId: string, slot: string = 'main'): Promise<void> {
    const state = useGameStore.getState();

    const data = sanitizeForFirestore({
        userId,
        slot,
        money: state.money,
        inventory: state.inventory,
        buildings: state.buildings,
        belts: state.belts,
        splitters: state.splitters,
        beltPhase: state.beltPhase,
        beltDir: state.beltDir,
        islandRadius: state.islandRadius,
        skills: state.skills,
        skillPoints: state.skillPoints,
        techs: state.techs,
        research: state.research,
        nodes: state.nodes,
        drops: state.drops,
        robots: state.robots,
        playerCell: state.playerCell,
        nextSpawnAt: state.nextSpawnAt,
        energy: state.energy,
        lastEnergyAt: state.lastEnergyAt,
        market: state.market,
        xp: state.xp,
        level: state.level,
        lastTickAt: state.lastTickAt,
        questIndex: state.questIndex,
        stats: state.stats,
        tutorialSeen: state.tutorialSeen,
        victorySeen: state.victorySeen,
        mode: state.mode,
        muted: state.muted,
        speed: state.speed,
        updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, collectionName, `${userId}_${slot}`), data, { merge: true });
}

/** Загружает сохранение */
export async function loadGame(userId: string, slot: string = 'main'): Promise<boolean> {
    const snap = await getDoc(doc(db, collectionName, `${userId}_${slot}`));
    if (!snap.exists()) return false;

    const data = snap.data();

    useGameStore.setState({
        money: data.money,
        inventory: data.inventory,
        buildings: data.buildings,
        belts: data.belts,
        splitters: data.splitters,
        beltPhase: data.beltPhase,
        beltDir: data.beltDir,
        islandRadius: data.islandRadius,
        skills: data.skills,
        skillPoints: data.skillPoints,
        techs: data.techs,
        research: data.research,
        nodes: data.nodes,
        drops: data.drops,
        robots: data.robots,
        playerCell: data.playerCell,
        nextSpawnAt: data.nextSpawnAt,
        energy: data.energy,
        lastEnergyAt: data.lastEnergyAt,
        market: data.market,
        xp: data.xp,
        level: data.level,
        lastTickAt: data.lastTickAt,
        questIndex: data.questIndex,
        stats: data.stats,
        tutorialSeen: data.tutorialSeen,
        victorySeen: data.victorySeen,
        mode: data.mode,
        muted: data.muted,
        speed: data.speed,
        worldKey: useGameStore.getState().worldKey + 1, // Перезапуск сцены
    });

    return true;
}

/** Получает список сохранений пользователя */
export async function listSaves(userId: string): Promise<SaveMeta[]> {
    const q = query(
        collection(db, collectionName),
        where('userId', '==', userId),
        orderBy('updatedAt', 'desc'),
        limit(10)
    );

    const snap = await getDocs(q);

    return snap.docs.map((d) => ({
        id: d.id,
        name: d.data().slot,
        level: d.data().level,
        money: d.data().money,
        islandRadius: d.data().islandRadius,
        updatedAt: d.data().updatedAt?.toDate() || null,
    }));
}

/** Удаляет сохранение */
export async function deleteSave(userId: string, slot: string): Promise<void> {
    await setDoc(doc(db, collectionName, `${userId}_${slot}`), {}, { merge: true });
}