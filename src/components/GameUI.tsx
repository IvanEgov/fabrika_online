import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { saveGame } from '../services/storage';
import { ITEMS, RESOURCE_TYPES, PRODUCT_TYPES, BOOST_TYPES, ENERGY_REGEN_MS, ROBOTS, ALL_ITEMS, MAX_RADIUS } from '../game/config';
import { maxEnergy, xpNeed, sellBonus } from '../game/economy';
import { storedTotal } from '../game/storage';
import { expansionCost, canExpand, nextRadius, islandArea, playerDamage, haulerCarry } from '../game/skills';
import { techEffects, TECHS, TECH_BY_ID, techReady } from '../game/techs';
import { unlockAudio, sfx } from '../game/sound';
import type { ItemType } from '../game/types';

function num(n: number): number {
    return Number.isFinite(n) ? n : 0;
}

function Row({ it, n, stored }: { it: ItemType; n: number; stored?: number }) {
    const count = num(n);
    const sc = num(stored ?? 0);
    return (
        <div className="inv-row">
            <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
            <span>
                {sc > 0 && <span className="inv-stored" title="На складах">📦{sc}</span>}
                <span style={{ color: count > 0 ? '#7ef0b2' : '#5a6b82', fontWeight: 700, marginLeft: 6 }}>{count}</span>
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
    const skills = useGameStore((s) => s.skills);
    const skillPoints = useGameStore((s) => s.skillPoints);
    const techs = useGameStore((s) => s.techs);
    const research = useGameStore((s) => s.research);
    const islandRadius = useGameStore((s) => s.islandRadius);
    const muted = useGameStore((s) => s.muted);
    const speed = useGameStore((s) => s.speed);
    const mode = useGameStore((s) => s.mode);
    const setMode = useGameStore((s) => s.setMode);
    const robots = useGameStore((s) => s.robots);
    const drops = useGameStore((s) => s.drops);
    const requestMarket = useGameStore((s) => s.requestMarket);
    const setSkillsOpen = useGameStore((s) => s.setSkillsOpen);
    const setTechOpen = useGameStore((s) => s.setTechOpen);
    const expandIsland = useGameStore((s) => s.expandIsland);
    const toggleMute = useGameStore((s) => s.toggleMute);
    const toggleSpeed = useGameStore((s) => s.toggleSpeed);
    const reset = useGameStore((s) => s.reset);

    // Аутентификация
    const user = useAuthStore((s) => s.user);
    const setModalOpen = useAuthStore((s) => s.setModalOpen);
    const logoutAndClear = useAuthStore((s) => s.logoutAndClear);
    const cloudSync = useAuthStore((s) => s.cloudSync);
    const setCloudSync = useAuthStore((s) => s.setCloudSync);

    const [now, setNow] = useState(Date.now());
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 400);
        return () => clearInterval(id);
    }, []);

    const moneySafe = num(money);
    const eff = techEffects(techs);
    const maxE = maxEnergy(buildings, now, eff.maxEnergyBonus);
    const regenMs = ENERGY_REGEN_MS * eff.energyRegenMul;
    const regen = energy < maxE ? Math.min(1, (now - num(lastEnergyAt)) / regenMs) : 1;
    const need = xpNeed(level);
    const breakers = robots.filter((r) => r.kind === 'breaker').length;
    const haulers = robots.filter((r) => r.kind === 'hauler').length;
    const beltCount = Object.keys(belts).length;
    const jammed = Object.values(belts).filter((b) => b.item && b.stuck >= 2).length;
    const stored = storedTotal(buildings);
    const storedSum = ALL_ITEMS.reduce((a, it) => a + num(stored[it]), 0);
    const growable = canExpand(islandRadius);
    const growCost = expansionCost(islandRadius);
    const bonusPct = Math.round((sellBonus(level, skills.trade, eff.sellMul) - 1) * 100);
    const readyTechs = TECHS.filter((t) => !techs.includes(t.id) && techReady(t.id, techs)).length;
    const rProg = research ? Math.min(1, (now - research.startedAt) / research.ms) : 0;

    const handleSave = async () => {
        if (!user) return;
        setSaving(true);
        try {
            await saveGame(user.uid, 'main');
            sfx.quest();
            alert('Игра сохранена в облако!');
        } catch (e) {
            alert('Ошибка сохранения: ' + e);
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div className="hud-card hud-left">
                <div className="hud-title">🏭 FABRIKA <span>ONLINE</span></div>
                <div className="hud-level">
                    <span>⭐ Уровень {num(level)}</span>
                    <span className="hud-dim">{num(xp)}/{need} XP · продажа +{bonusPct}%</span>
                </div>
                <div className="bar"><div className="bar-fill xp" style={{ width: Math.min(100, (num(xp) / need) * 100) + '%' }} /></div>

                {/* Кнопка профиля */}
                <button
                    className="ctl profile-btn"
                    style={{ width: '100%', marginTop: 10 }}
                    onClick={() => { unlockAudio(); setModalOpen(true); }}
                    title={user ? 'Профиль: ' + user.email : 'Войти в аккаунт'}
                >
                    {user ? '👤 ' + (user.email?.split('@')[0] || 'Профиль') : '🔐 Войти / Регистрация'}
                </button>

                {/* Облачное сохранение */}
                {user && (
                    <div className="cloud-controls">
                        <label className="cloud-toggle">
                            <input
                                type="checkbox"
                                checked={cloudSync}
                                onChange={(e) => setCloudSync(e.target.checked)}
                            />
                            ☁️ Облачное сохранение
                        </label>
                        {cloudSync && (
                            <button
                                className="trade-btn"
                                onClick={handleSave}
                                disabled={saving}
                            >
                                {saving ? '⏳ Сохранение...' : '💾 Сохранить'}
                            </button>
                        )}
                        <button
                            className="trade-btn"
                            style={{ borderColor: '#ff8a8a' }}
                            onClick={async () => {
                                if (confirm('Выйти из аккаунта?')) {
                                    await logoutAndClear();
                                }
                            }}
                        >
                            Выйти
                        </button>
                    </div>
                )}

                {/* Рынок */}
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

                {/* Исследования */}
                <button
                    className={'ctl tech-cta' + (research ? ' busy' : readyTechs > 0 ? ' pulse' : '')}
                    title="Дерево исследований: технологии за монеты и материалы"
                    onClick={() => { unlockAudio(); sfx.open(); setTechOpen(true); }}
                >
                    {research
                        ? <>{TECH_BY_ID[research.id].icon} {TECH_BY_ID[research.id].name} · {Math.round(rProg * 100)}%</>
                        : <>🔬 Исследования{readyTechs > 0 ? <span className="badge-num teal">{readyTechs}</span> : null}</>}
                </button>
                {research && <div className="bar tiny"><div className="bar-fill research" style={{ width: rProg * 100 + '%' }} /></div>}

                {/* Навыки и расширение */}
                <div className="hud-actions">
                    <button
                        className={'ctl skill-btn' + (num(skillPoints) > 0 ? ' pulse' : '')}
                        title="Навыки: урон, скорость, логистика, торговля"
                        onClick={() => { unlockAudio(); sfx.open(); setSkillsOpen(true); }}
                    >
                        🎓 Навыки{num(skillPoints) > 0 ? <span className="badge-num">{num(skillPoints)}</span> : null}
                    </button>
                    <button
                        className="ctl grow-btn"
                        disabled={!growable || moneySafe < growCost}
                        title={growable
                            ? 'Радиус ' + islandRadius + ' → ' + nextRadius(islandRadius) + ' · клеток ' + islandArea(islandRadius) + ' → ' + islandArea(nextRadius(islandRadius))
                            : 'Остров максимального размера'}
                        onClick={() => { unlockAudio(); if (!expandIsland()) sfx.error(); }}
                    >
                        {growable ? <>🗺 +{nextRadius(islandRadius) - islandRadius} · {growCost}💰</> : '🗺 Максимум'}
                    </button>
                </div>

                {/* Территория */}
                <div className="hud-territory">
                    🗺 радиус <b>{num(islandRadius)}</b>/{MAX_RADIUS} · {islandArea(islandRadius)} клеток
                    <span className="hud-dim"> · удар {playerDamage(skills)} · груз {haulerCarry(skills, techs)}</span>
                </div>
                <div className="hud-territory" style={{ color: '#b794f4' }}>
                    🔬 технологий <b>{techs.length}</b>/{TECHS.length}
                    <span className="hud-dim"> · цеха ×{eff.prodSpeed.toFixed(2)} · ленты ×{eff.beltSpeed.toFixed(2)}</span>
                </div>

                {/* Настройки */}
                <div className="hud-controls">
                    <button className="ctl" onClick={() => { unlockAudio(); toggleMute(); }} title="Звук">{muted ? '🔇' : '🔊'}</button>
                    <button className="ctl" onClick={() => { unlockAudio(); toggleSpeed(); }} title="Скорость игры">⏩ {speed}×</button>
                    <button className="ctl danger" title="Новая игра" onClick={() => { unlockAudio(); if (window.confirm('Сбросить весь прогресс и начать заново?')) reset(); }}>↺</button>
                </div>

                {/* Роботы */}
                <div className="hud-robots">
                    <span title="Разрушители">⛏️ {breakers}/{ROBOTS.breaker.max + eff.robotMaxBonus}</span>
                    <span title="Носильщики">📦 {haulers}/{ROBOTS.hauler.max + eff.robotMaxBonus}</span>
                    <span title="Россыпь на земле">✨ {drops.length}</span>
                </div>
                <div className="hud-robots">
                    <span title="Конвейеры">🔗 {beltCount}</span>
                    <span title="Экспортировано по ленте" style={{ color: '#7ef0b2' }}>📡 {num(stats.exported)}</span>
                    {jammed > 0 && <span title="Заторы на лентах" style={{ color: '#ff8a8a' }}>⛔ {jammed}</span>}
                </div>
            </div>

            {/* Режимы */}
            <div className="mode-bar">
                <button className={'mode-btn' + (mode === 'move' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('move'); }}>
                    <b>🖱️ Движение</b><i>ЛКМ — идти · Q</i>
                </button>
                <button className={'mode-btn break' + (mode === 'break' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('break'); }}>
                    <b>⛏️ Разрушение</b><i>ЛКМ — удар · E · ПКМ всегда</i>
                </button>
            </div>

            {/* Инвентарь */}
            <div className="hud-card hud-right">
                <div className="hud-money">💰 {moneySafe.toLocaleString('ru-RU')}</div>
                <div className="hud-energy">
                    <span>⚡ {num(energy)}/{num(maxE)}</span>
                    <div className="bar small"><div className="bar-fill energy" style={{ width: (maxE > 0 ? (num(energy) / maxE) : 0) * 100 + '%' }} /></div>
                    <div className="bar tiny"><div className="bar-fill regen" style={{ width: regen * 100 + '%' }} /></div>
                </div>
                <div className="inv-title">Рюкзак / на рынке</div>
                {RESOURCE_TYPES.map((t) => <Row key={t} it={t} n={inventory[t] ?? 0} />)}
                <div className="inv-title">Продукция</div>
                {PRODUCT_TYPES.map((t) => <Row key={t} it={t} n={inventory[t] ?? 0} stored={stored[t] ?? 0} />)}
                <div className="inv-title">Бусты</div>
                {BOOST_TYPES.map((t) => <Row key={t} it={t} n={inventory[t] ?? 0} />)}
                <div className="inv-title">📦 На складах · {storedSum}</div>
                {storedSum === 0
                    ? <div className="hud-dim">Построй 🧰 Ящик / 📦 Склад</div>
                    : ALL_ITEMS.filter((it) => num(stored[it]) > 0).map((it) => (
                        <div key={it} className="inv-row">
                            <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
                            <span style={{ color: '#4fd1c5', fontWeight: 700 }}>{num(stored[it])}</span>
                        </div>
                    ))}
            </div>
        </>
    );
}