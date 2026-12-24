import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from 'firebase/auth';
import { watchAuth, logout, readProfile, writeProfile } from '../services/auth';
import { useGameStore } from './store';

export type SessionPhase = 'idle' | 'flush' | 'wipe' | 'load' | 'claim';

interface AuthState {
    user: User | null;
    name: string;
    loading: boolean;
    modalOpen: boolean;
    cloudSync: boolean;
    lastSyncAt: number;
    syncing: boolean;
    /** Кому принадлежит остров, который сейчас в памяти. null — гость. */
    worldOwner: string | null;
    switching: boolean;
    phase: SessionPhase;
    cloudError: string;
    setUser: (u: User | null) => void;
    setName: (n: string) => void;
    setModalOpen: (v: boolean) => void;
    setCloudSync: (v: boolean) => void;
    claimWorld: (uid: string | null) => void;
    rename: (n: string) => Promise<void>;
    syncNow: () => Promise<void>;
    saveOwned: (uid: string) => Promise<boolean>;
    loadFromCloud: () => Promise<boolean>;
    logoutAndClear: () => Promise<void>;
    switchAccount: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            name: '',
            loading: true,
            modalOpen: false,
            cloudSync: true,
            lastSyncAt: 0,
            syncing: false,
            worldOwner: null,
            switching: false,
            phase: 'idle',
            cloudError: '',

            setUser: (u) => set({ user: u, loading: false }),
            setName: (n) => set({ name: n }),
            setModalOpen: (v) => set({ modalOpen: v }),
            setCloudSync: (v) => set({ cloudSync: v }),
            claimWorld: (uid) => set({ worldOwner: uid, lastSyncAt: uid ? Date.now() : 0 }),

            rename: async (n) => {
                const u = get().user;
                const clean = n.trim().slice(0, 24);
                if (!u || !clean) return;
                const { renamePlayer } = await import('../services/auth');
                await renamePlayer(u.uid, clean);
                set({ name: clean });
            },

            /** Единственная точка записи в облако. Пишет только остров своего владельца. */
            saveOwned: async (uid) => {
                const s = get();
                if (!uid || s.worldOwner !== uid) return false;
                try {
                    const { saveGame } = await import('../services/storage');
                    await saveGame(uid, 'main');
                    set({ lastSyncAt: Date.now(), cloudError: '' });
                    return true;
                } catch (e: unknown) {
                    set({ cloudError: e instanceof Error ? e.message : String(e) });
                    return false;
                }
            },

            syncNow: async () => {
                const s = get();
                if (!s.user || s.switching || s.syncing || !s.cloudSync) return;
                if (s.worldOwner !== s.user.uid) return;
                set({ syncing: true });
                await get().saveOwned(s.user.uid);
                set({ syncing: false });
            },

            loadFromCloud: async () => {
                const s = get();
                if (!s.user || s.switching) return false;
                set({ switching: true, phase: 'load' });
                try {
                    const { loadGameDetailed } = await import('../services/storage');
                    const res = await loadGameDetailed(s.user.uid, 'main');
                    if (res === 'loaded') {
                        set({ worldOwner: s.user.uid, lastSyncAt: Date.now(), cloudError: '' });
                        return true;
                    }
                    set({ cloudError: 'В облаке нет сейва для этого аккаунта' });
                    return false;
                } catch (e: unknown) {
                    set({ cloudError: e instanceof Error ? e.message : String(e) });
                    return false;
                } finally {
                    set({ switching: false, phase: 'idle' });
                }
            },

            logoutAndClear: async () => {
                const s = get();
                if (s.user && s.worldOwner === s.user.uid && s.cloudSync) {
                    set({ phase: 'flush', switching: true });
                    await get().saveOwned(s.user.uid);
                }
                await logout();
            },

            switchAccount: async () => {
                await get().logoutAndClear();
                set({ modalOpen: true });
            },
        }),
        {
            name: 'fabrika-auth',
            partialize: (s) => ({
                cloudSync: s.cloudSync,
                name: s.name,
                lastSyncAt: s.lastSyncAt,
                worldOwner: s.worldOwner,
            }),
        },
    ),
);

function errText(e: unknown): string {
    const code = (e as { code?: string })?.code ?? '';
    if (code === 'permission-denied') return 'Нет доступа к сейву этого аккаунта';
    if (code === 'unavailable' || code === 'failed-precondition') return 'Облако недоступно — играем локально';
    return e instanceof Error ? e.message : String(e);
}

function worldHasProgress(): boolean {
    const g = useGameStore.getState();
    return g.buildings.length > 0 || g.techs.length > 0 || g.stats.broken > 0 || g.level > 1;
}

/**
 * Полная смена владельца мира:
 * 1) сбросить остров уходящего аккаунта в его собственный сейв,
 * 2) стереть мир из памяти,
 * 3) загрузить сейв входящего аккаунта либо начать заново,
 * 4) закрепить мир за новым владельцем.
 * Пока идёт смена, любая запись в облако заблокирована.
 */
async function switchTo(u: User | null): Promise<void> {
    const s = useAuthStore.getState();
    const nextUid = u?.uid ?? null;
    const prevOwner = s.worldOwner;
    const sameOwner = prevOwner === nextUid;
    const guestWorld = prevOwner === null;
    const hadProgress = worldHasProgress();

    useAuthStore.setState({ switching: true, phase: 'flush', user: u, cloudError: '', loading: false });

    if (prevOwner && !sameOwner && s.cloudSync) {
        await useAuthStore.getState().saveOwned(prevOwner);
    }

    if (!u) {
        if (!guestWorld) {
            useAuthStore.setState({ phase: 'wipe' });
            useGameStore.getState().reset();
        }
        useAuthStore.setState({
            worldOwner: null, name: '', lastSyncAt: 0,
            switching: false, phase: 'idle', user: null,
        });
        return;
    }

    let name = u.displayName ?? u.email?.split('@')[0] ?? 'Игрок';
    try {
        const remoteName = await readProfile(u.uid);
        if (remoteName) name = remoteName;
        else await writeProfile(u.uid, name, u.email ?? '');
    } catch {
        /* профиль не критичен для входа */
    }
    useAuthStore.setState({ name, phase: 'load' });

    let res: 'loaded' | 'empty' | 'error' = 'empty';
    try {
        const { loadGameDetailed } = await import('../services/storage');
        res = await loadGameDetailed(u.uid, 'main');
    } catch (e: unknown) {
        res = 'error';
        useAuthStore.setState({ cloudError: errText(e) });
    }

    if (res === 'loaded') {
        useAuthStore.setState({ worldOwner: u.uid, lastSyncAt: Date.now() });
    } else if (res === 'empty') {
        const adopt = (guestWorld || sameOwner) && hadProgress;
        if (!adopt) {
            useAuthStore.setState({ phase: 'wipe' });
            useGameStore.getState().reset();
        }
        useAuthStore.setState({ phase: 'claim', worldOwner: u.uid });
        if (useAuthStore.getState().cloudSync) {
            await useAuthStore.getState().saveOwned(u.uid);
        }
    } else {
        if (!sameOwner) {
            useAuthStore.setState({ phase: 'wipe' });
            useGameStore.getState().reset();
        }
        useAuthStore.setState({ worldOwner: u.uid });
    }

    useAuthStore.setState({ switching: false, phase: 'idle' });
}

let started = false;
let booted = false;
let pendingTimer: number | undefined;

export function initAuthSync(): void {
    if (started) return;
    started = true;

    watchAuth((u) => {
        const s = useAuthStore.getState();
        const nextUid = u?.uid ?? null;
        if (booted && nextUid === (s.user?.uid ?? null)) {
            useAuthStore.setState({ user: u, loading: false });
            return;
        }
        booted = true;
        void switchTo(u);
    });

    setInterval(() => { void useAuthStore.getState().syncNow(); }, 15000);

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') void useAuthStore.getState().syncNow();
    });
    window.addEventListener('pagehide', () => { void useAuthStore.getState().syncNow(); });

    useGameStore.subscribe((s, prev) => {
        const st = useAuthStore.getState();
        if (st.switching || !st.user || st.worldOwner !== st.user.uid) return;
        const significant =
            s.buildings.length !== prev.buildings.length ||
            s.techs.length !== prev.techs.length ||
            s.questIndex !== prev.questIndex ||
            s.level !== prev.level ||
            s.islandRadius !== prev.islandRadius;
        if (!significant) return;
        if (pendingTimer) window.clearTimeout(pendingTimer);
        pendingTimer = window.setTimeout(() => { void useAuthStore.getState().syncNow(); }, 2500);
    });
}