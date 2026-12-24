import { create } from 'zustand';
import type { BuildingCategory } from '../game/buildingCategories';

export type MobileTab = 'build' | 'quests' | 'more' | null;
export type MobileCat = BuildingCategory | 'flow' | 'robots';

interface UIState {
    shopOpen: boolean;
    changelogOpen: boolean;
    auditOpen: boolean;
    gridOpen: boolean;
    tab: MobileTab;
    cat: MobileCat;
    questOpen: boolean;
    setShopOpen: (v: boolean) => void;
    setChangelogOpen: (v: boolean) => void;
    setAuditOpen: (v: boolean) => void;
    setGridOpen: (v: boolean) => void;
    setTab: (t: MobileTab) => void;
    setCat: (c: MobileCat) => void;
    setQuestOpen: (v: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
    shopOpen: false,
    changelogOpen: false,
    auditOpen: false,
    gridOpen: false,
    tab: null,
    cat: 'production',
    questOpen: false,
    setShopOpen: (v) => set({ shopOpen: v }),
    setChangelogOpen: (v) => set({ changelogOpen: v }),
    setAuditOpen: (v) => set({ auditOpen: v }),
    setGridOpen: (v) => set({ gridOpen: v }),
    setTab: (t) => set({ tab: t }),
    setCat: (c) => set({ cat: c }),
    setQuestOpen: (v) => set({ questOpen: v }),
}));