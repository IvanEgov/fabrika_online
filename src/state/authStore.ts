import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from 'firebase/auth';
import { watchAuth, logout } from '../services/auth';
import { saveGame, loadGame } from '../services/storage';

interface AuthState {
    user: User | null;
    loading: boolean;
    modalOpen: boolean;
    cloudSync: boolean;
    setUser: (user: User | null) => void;
    setModalOpen: (open: boolean) => void;
    setCloudSync: (enabled: boolean) => void;
    logoutAndClear: () => Promise<void>;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            loading: true,
            modalOpen: false,
            cloudSync: false,

            setUser: (user) => set({ user, loading: false }),
            setModalOpen: (open) => set({ modalOpen: open }),
            setCloudSync: (enabled) => set({ cloudSync: enabled }),

            logoutAndClear: async () => {
                await logout();
                set({ user: null, cloudSync: false });
            },
        }),
        {
            name: 'fabrika-auth',
            partialize: (s) => ({ cloudSync: s.cloudSync }),
        }
    )
);

// Инициализация слушателя авторизации
watchAuth((user) => {
    const state = useAuthStore.getState();
    state.setUser(user);

    // Автоматическая загрузка при входе
    if (user && state.cloudSync) {
        loadGame(user.uid, 'main').catch(console.error);
    }
});