import { useGameStore } from '../state/store';
import { RESOURCES } from '../game/config';
import type { ResourceType } from '../game/types';

export function GameUI() {
    const money = useGameStore((s) => s.money);
    const inventory = useGameStore((s) => s.inventory);
    const types = Object.keys(RESOURCES) as ResourceType[];

    return (
        <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0,0,0,0.8)', color: '#fff', padding: 15, borderRadius: 8, minWidth: 200, border: '1px solid #4a5568' }}>
            <div style={{ marginBottom: 8, fontWeight: 'bold' }}>💰 {money}</div>
            {types.map((t) => (
                <div key={t} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                    <span>{RESOURCES[t].icon} {RESOURCES[t].name}</span>
                    <span style={{ color: inventory[t] > 0 ? '#48bb78' : '#718096' }}>{inventory[t]}</span>
                </div>
            ))}
        </div>
    );
}