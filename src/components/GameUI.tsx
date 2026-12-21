import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { ITEMS, RESOURCE_TYPES, PRODUCT_TYPES, BOOST_TYPES, ENERGY_REGEN_MS, ROBOTS } from '../game/config';
import { maxEnergy, xpNeed } from '../game/economy';
import { unlockAudio } from '../game/sound';
import type { ItemType } from '../game/types';

function Row({ it, n }: { it: ItemType; n: number }) {
    return (
        <div className="inv-row">
            <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
            <span style={{ color: n > 0 ? '#7ef0b2' : '#5a6b82', fontWeight: 700 }}>{n}</span>
        </div>
    );
}

export function GameUI() {
    const money = useGameStore((s) => s.money);
    const inventory = useGameStore((s) => s.inventory);
    const energy = useGameStore((s) => s.energy);
    const lastEnergyAt = useGameStore((s) => s.lastEnergyAt);
    const buildings = useGameStore((s) => s.buildings);
    const xp = useGameStore((s) => s.xp);
    const level = useGameStore((s) => s.level);
    const muted = useGameStore((s) => s.muted);
    const speed = useGameStore((s) => s.speed);
    const mode = useGameStore((s) => s.mode);
    const setMode = useGameStore((s) => s.setMode);
    const robots = useGameStore((s) => s.robots);
    const drops = useGameStore((s) => s.drops);
    const toggleMute = useGameStore((s) => s.toggleMute);
    const toggleSpeed = useGameStore((s) => s.toggleSpeed);
    const reset = useGameStore((s) => s.reset);

    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(id);
    }, []);

    const maxE = maxEnergy(buildings, now);
    const regen = energy < maxE ? Math.min(1, (now - lastEnergyAt) / ENERGY_REGEN_MS) : 1;
    const need = xpNeed(level);
    const breakers = robots.filter((r) => r.kind === 'breaker').length;
    const haulers = robots.filter((r) => r.kind === 'hauler').length;

    return (
        <>
            <div className="hud-card hud-left">
                <div className="hud-title">🏭 FABRIKA <span>ONLINE</span></div>
                <div className="hud-level">
                    <span>⭐ Уровень {level}</span>
                    <span className="hud-dim">{xp}/{need} XP · продажа +{(level - 1) * 5}%</span>
                </div>
                <div className="bar"><div className="bar-fill xp" style={{ width: Math.min(100, (xp / need) * 100) + '%' }} /></div>
                <div className="hud-controls">
                    <button className="ctl" onClick={() => { unlockAudio(); toggleMute(); }} title="Звук">{muted ? '🔇' : '🔊'}</button>
                    <button className="ctl" onClick={() => { unlockAudio(); toggleSpeed(); }} title="Скорость">⏩ {speed}×</button>
                    <button className="ctl danger" title="Сброс" onClick={() => { unlockAudio(); if (window.confirm('Сбросить весь прогресс?')) reset(); }}>↺</button>
                </div>
                <div className="hud-robots">
                    <span>⛏️ {breakers}/{ROBOTS.breaker.max}</span>
                    <span>📦 {haulers}/{ROBOTS.hauler.max}</span>
                    <span>✨ {drops.length}</span>
                </div>
            </div>

            <div className="mode-bar">
                <button className={'mode-btn' + (mode === 'move' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('move'); }}>
                    <b>🖱️ Движение</b><i>ЛКМ — идти · Q</i>
                </button>
                <button className={'mode-btn break' + (mode === 'break' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('break'); }}>
                    <b>⛏️ Разрушение</b><i>ЛКМ — удар · E · ПКМ всегда</i>
                </button>
            </div>

            <div className="hud-card hud-right">
                <div className="hud-money">💰 {money.toLocaleString('ru-RU')}</div>
                <div className="hud-energy">
                    <span>⚡ {energy}/{maxE}</span>
                    <div className="bar small"><div className="bar-fill energy" style={{ width: (energy / maxE) * 100 + '%' }} /></div>
                    <div className="bar tiny"><div className="bar-fill regen" style={{ width: regen * 100 + '%' }} /></div>
                </div>
                <div className="inv-title">Сырьё</div>
                {RESOURCE_TYPES.map((t) => <Row key={t} it={t} n={inventory[t]} />)}
                <div className="inv-title">Продукция</div>
                {PRODUCT_TYPES.map((t) => <Row key={t} it={t} n={inventory[t]} />)}
                <div className="inv-title">Бусты</div>
                {BOOST_TYPES.map((t) => <Row key={t} it={t} n={inventory[t]} />)}
            </div>
        </>
    );
}