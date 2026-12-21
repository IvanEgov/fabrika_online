import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { ITEMS, RESOURCE_TYPES, PRODUCT_TYPES, BOOST_TYPES, ENERGY_REGEN_MS, ROBOTS, ALL_ITEMS } from '../game/config';
import { maxEnergy, xpNeed } from '../game/economy';
import { storedTotal } from '../game/storage';
import { unlockAudio, sfx } from '../game/sound';
import type { ItemType } from '../game/types';

function Row({ it, n, stored }: { it: ItemType; n: number; stored?: number }) {
    return (
        <div className="inv-row">
            <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
            <span>
                {stored !== undefined && stored > 0 && <span className="inv-stored" title="На складах">📦{stored}</span>}
                <span style={{ color: n > 0 ? '#7ef0b2' : '#5a6b82', fontWeight: 700, marginLeft: 6 }}>{n}</span>
            </span>
        </div>
    );
}

export function GameUI() {
    const money = useGameStore((s) => s.money);
    const inventory = useGameStore((s) => s.inventory);
    const energy = useGameStore((s) => s.energy);
    const lastEnergyAt = useGameStore((s) => s.lastEnergyAt);
    const buildings = useGameStore((s) => s.buildings);
    const belts = useGameStore((s) => s.belts);
    const stats = useGameStore((s) => s.stats);
    const xp = useGameStore((s) => s.xp);
    const level = useGameStore((s) => s.level);
    const muted = useGameStore((s) => s.muted);
    const speed = useGameStore((s) => s.speed);
    const mode = useGameStore((s) => s.mode);
    const setMode = useGameStore((s) => s.setMode);
    const robots = useGameStore((s) => s.robots);
    const drops = useGameStore((s) => s.drops);
    const requestMarket = useGameStore((s) => s.requestMarket);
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
    const beltCount = Object.keys(belts).length;
    const jammed = Object.values(belts).filter((b) => b.item && b.stuck >= 2).length;
    const stored = storedTotal(buildings);
    const storedSum = ALL_ITEMS.reduce((a, it) => a + stored[it], 0);

    return (
        <>
            <div className="hud-card hud-left">
                <div className="hud-title">🏭 FABRIKA <span>ONLINE</span></div>
                <div className="hud-level">
                    <span>⭐ Уровень {level}</span>
                    <span className="hud-dim">{xp}/{need} XP · продажа +{(level - 1) * 5}%</span>
                </div>
                <div className="bar"><div className="bar-fill xp" style={{ width: Math.min(100, (xp / need) * 100) + '%' }} /></div>

                <button
                    className="ctl"
                    style={{
                        width: '100%', marginTop: 10, padding: '8px 10px', fontWeight: 800, letterSpacing: '0.5px',
                        color: '#04121f', border: '1px solid #9fd8ff', background: 'linear-gradient(135deg, #2b6cb0, #63b3ed)',
                    }}
                    title="Телепорт к терминалу и вход на рынок (R)"
                    onClick={() => { unlockAudio(); sfx.open(); requestMarket(); }}
                >
                    📡 ВОЙТИ НА РЫНОК
                </button>

                <div className="hud-controls">
                    <button className="ctl" onClick={() => { unlockAudio(); toggleMute(); }} title="Звук">{muted ? '🔇' : '🔊'}</button>
                    <button className="ctl" onClick={() => { unlockAudio(); toggleSpeed(); }} title="Скорость">⏩ {speed}×</button>
                    <button className="ctl danger" title="Сброс" onClick={() => { unlockAudio(); if (window.confirm('Сбросить весь прогресс?')) reset(); }}>↺</button>
                </div>
                <div className="hud-robots">
                    <span title="Разрушители">⛏️ {breakers}</span>
                    <span title="Носильщики">📦 {haulers}</span>
                    <span title="Россыпь на земле">✨ {drops.length}</span>
                </div>
                <div className="hud-robots">
                    <span title="Конвейеры">🔗 {beltCount}</span>
                    <span title="Экспортировано по ленте" style={{ color: '#7ef0b2' }}>📡 {stats.exported}</span>
                    {jammed > 0 && <span title="Заторы на лентах" style={{ color: '#ff8a8a' }}>⛔ {jammed}</span>}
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
                <div className="inv-title">Рюкзак / на рынке</div>
                {RESOURCE_TYPES.map((t) => <Row key={t} it={t} n={inventory[t]} />)}
                <div className="inv-title">Продукция</div>
                {PRODUCT_TYPES.map((t) => <Row key={t} it={t} n={inventory[t]} stored={stored[t]} />)}
                <div className="inv-title">Бусты</div>
                {BOOST_TYPES.map((t) => <Row key={t} it={t} n={inventory[t]} />)}
                <div className="inv-title">📦 На складах · {storedSum}</div>
                {storedSum === 0
                    ? <div className="hud-dim">Построй 🧰 Ящик / 📦 Склад</div>
                    : ALL_ITEMS.filter((it) => stored[it] > 0).map((it) => (
                        <div key={it} className="inv-row">
                            <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
                            <span style={{ color: '#4fd1c5', fontWeight: 700 }}>{stored[it]}</span>
                        </div>
                    ))}
            </div>
        </>
    );
}