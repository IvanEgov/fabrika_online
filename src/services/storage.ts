import {
    doc, setDoc, getDoc, collection, query, where, getDocs, orderBy, limit, serverTimestamp, deleteDoc,
} from 'firebase/firestore';
import type { DocumentData } from 'firebase/firestore';
import { db } from './firebase';

export interface SaveMeta {
    id: string;
    name: string;
    level: number;
    money: number;
    islandRadius: number;
    updatedAt: Date | null;
}

const COLLECTION = 'saves';

type Plain = Record<string, unknown>;

function sanitize(value: unknown): unknown {
    if (value === undefined) return null;
    if (value === null) return null;
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    if (typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(sanitize);
    const out: Plain = {};
    for (const key of Object.keys(value as Plain)) {
        const v = (value as Plain)[key];
        if (v === undefined) continue;
        if (typeof v === 'function') continue;
        out[key] = sanitize(v);
    }
    return out;
}

const FIELDS = [
    'money', 'inventory', 'buildings', 'belts', 'splitters', 'beltPhase', 'beltDir',
    'islandRadius', 'skills', 'skillPoints', 'techs', 'research', 'lastIncomeAt',
    'nodes', 'drops', 'robots', 'playerCell', 'nextSpawnAt', 'energy', 'lastEnergyAt',
    'market', 'xp', 'level', 'lastTickAt', 'questIndex', 'stats',
    'tutorialSeen', 'victorySeen', 'mode', 'muted', 'speed',
] as const;

export async function saveGame(userId: string, slot = 'main'): Promise<void> {
    const { useGameStore } = await import('../state/store');
    const state = useGameStore.getState() as unknown as Plain;
    const payload: Plain = { userId, slot };
    for (const f of FIELDS) payload[f] = state[f];
    const data = sanitize(payload) as Plain;
    data.updatedAt = serverTimestamp();
    await setDoc(doc(db, COLLECTION, userId + '_' + slot), data, { merge: true });
}

export async function loadGame(userId: string, slot = 'main'): Promise<boolean> {
    const snap = await getDoc(doc(db, COLLECTION, userId + '_' + slot));
    if (!snap.exists()) return false;
    const data: DocumentData = snap.data();
    const { useGameStore } = await import('../state/store');
    const patch: Plain = {};
    for (const f of FIELDS) {
        if (data[f] !== undefined && data[f] !== null) patch[f] = data[f];
    }
    const cur = useGameStore.getState();
    useGameStore.setState({
        ...(patch as object),
        worldKey: cur.worldKey + 1,
    });
    return true;
}

export async function listSaves(userId: string): Promise<SaveMeta[]> {
    const q = query(
        collection(db, COLLECTION),
        where('userId', '==', userId),
        orderBy('updatedAt', 'desc'),
        limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
        const v = d.data();
        const ts = v.updatedAt as { toDate?: () => Date } | undefined;
        return {
            id: d.id,
            name: String(v.slot ?? 'main'),
            level: Number(v.level ?? 1),
            money: Number(v.money ?? 0),
            islandRadius: Number(v.islandRadius ?? 32),
            updatedAt: ts?.toDate ? ts.toDate() : null,
        };
    });
}

export async function deleteSave(userId: string, slot: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION, userId + '_' + slot));
}