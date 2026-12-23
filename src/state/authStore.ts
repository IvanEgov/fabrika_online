import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from 'firebase/auth';
import { watchAuth, logout, readProfile, writeProfile } from '../services/auth';
import { useGameStore } from './store';

interface AuthState {
    user: User | null;
    name: string;
    loading: boolean;
    modalOpen: boolean;
    cloudSync: boolean;
    lastSyncAt: number;
    syncing: boolean;
    setUser: (u: User | null) => void;
    setName: (n: string) => void;
    setModalOpen: (v: boolean) => void;
    setCloudSync: (v: boolean) => void;
    rename: (n: string) => Promise<void>;
    syncNow: () => Promise<void>;
    logoutAndClear: () => Promise<void>;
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
            setUser: (u) => set({ user: u, loading: false }),
            setName: (n) => set({ name: n }),
            setModalOpen: (v) => set({ modalOpen: v }),
            setCloudSync: (v) => set({ cloudSync: v }),
            rename: async (n) => {
                const u = get().user;
                const clean = n.trim().slice(0, 24);
                if (!u || !clean) return;
                const { renamePlayer } = await import('../services/auth');
                await renamePlayer(u.uid, clean);
                set({ name: clean });
            },
            syncNow: async () => {
                const { user, cloudSync, syncing } = get();
                if (!user || !cloudSync || syncing) return;
                set({ syncing: true });
                const ok = await useGameStore.getState().cloudSave(user.uid);
                set({ syncing: false, lastSyncAt: ok ? Date.now() : get().lastSyncAt });
            },
            logoutAndClear: async () => {
                await get().syncNow();
                await logout();
                set({ user: null, name: '', lastSyncAt: 0 });
            },
        }),
        {
            name: 'fabrika-auth',
            partialize: (s) => ({ cloudSync: s.cloudSync, name: s.name, lastSyncAt: s.lastSyncAt }),
        },
    ),
);

let started = false;

/** Постоянная синхронизация: интервал, скрытие вкладки, закрытие страницы. */
export function initAuthSync(): void {
    if (started) return;
    started = true;

    watchAuth((u) => {
        const st = useAuthStore.getState();
        st.setUser(u);
        if (!u) { st.setName(''); return; }
        void (async () => {
            const remote = await readProfile(u.uid);
            const name = remote ?? u.displayName ?? u.email?.split('@')[0] ?? 'Игрок';
            useAuthStore.getState().setName(name);
            if (!remote) await writeProfile(u.uid, name, u.email ?? '');
            if (useAuthStore.getState().cloudSync) {
                const loaded = await useGameStore.getState().cloudLoad(u.uid);
                if (loaded) useAuthStore.setState({ lastSyncAt: Date.now() });
            }
        })();
    });

    setInterval(() => { void useAuthStore.getState().syncNow(); }, 15000);

    const onHide = () => {
        if (document.visibilityState === 'hidden') void useAuthStore.getState().syncNow();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', () => { void useAuthStore.getState().syncNow(); });

    let timer: number | undefined;
    useGameStore.subscribe((s, prev) => {
        const significant =
            s.buildings.length !== prev.buildings.length ||
            s.techs.length !== prev.techs.length ||
            s.questIndex !== prev.questIndex ||
            s.level !== prev.level ||
            s.islandRadius !== prev.islandRadius;
        if (!significant) return;
        if (timer) window.clearTimeout(timer);
        timer = window.setTimeout(() => { void useAuthStore.getState().syncNow(); }, 2500);
    });
}