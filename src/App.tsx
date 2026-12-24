import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { IslandScene } from './game/scenes/IslandScene';
import { GameUI } from './components/GameUI';
import { BuildPanel } from './components/BuildPanel';
import { MarketPanel } from './components/MarketPanel';
import { BuildingModal } from './components/BuildingModal';
import { FlowModal } from './components/FlowModal';
import { SkillsPanel } from './components/SkillsPanel';
import { TechTree } from './components/TechTree';
import { ShopModal } from './components/ShopModal';
import { AuthModal } from './components/AuthModal';
import { Diagnostics } from './components/Diagnostics';
import { MobileShell } from './components/MobileShell';
import { ChangelogPanel } from './components/ChangelogPanel';
import { AuditPanel } from './components/AuditPanel';
import { AccountPanel } from './components/AccountPanel';
import { GridPanel } from './components/GridPanel';
import { PlacementHud } from './components/PlacementHud';
import { SessionVeil } from './components/SessionVeil';
import { QuestCard, WelcomeCard, VictoryModal } from './components/Overlays';
import { sanitizeStore } from './state/sanitize';
import { initAuthSync } from './state/authStore';

export default function App() {
    const ref = useRef<Phaser.Game | null>(null);

    useEffect(() => {
        sanitizeStore();
        initAuthSync();
        if (ref.current) return;
        ref.current = new Phaser.Game({
            type: Phaser.AUTO,
            parent: 'game',
            backgroundColor: '#12203a',
            scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
            scene: [IslandScene],
        });
        return () => { ref.current?.destroy(true); ref.current = null; };
    }, []);

    return (
        <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
            <div id="game" style={{ width: '100%', height: '100%' }} />
            <GameUI />
            <QuestCard />
            <BuildPanel />
            <PlacementHud />
            <MarketPanel />
            <BuildingModal />
            <FlowModal />
            <SkillsPanel />
            <TechTree />
            <ShopModal />
            <ChangelogPanel />
            <AuditPanel />
            <AccountPanel />
            <GridPanel />
            <AuthModal />
            <WelcomeCard />
            <VictoryModal />
            <MobileShell />
            <Diagnostics />
            <SessionVeil />
        </div>
    );
}