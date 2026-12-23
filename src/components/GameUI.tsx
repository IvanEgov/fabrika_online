import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { ITEMS, TRADE_ITEMS, ROBOTS, ENERGY_PACK, MAX_RADIUS } from '../game/config';
import { xpNeed, robotPrice, maxEnergy } from '../game/economy';
import { storedTotal } from '../game/storage';
import { computeBonuses } from '../game/bonuses';
import { supplyOf, resolveGrid, fmtW } from '../game/power';
import { expansionCost } from '../game/skills';
import { TECHS } from '../game/techs';
import { unlockAudio, sfx, setMuted } from '../game/sound';
import './ui-extras.css';

export function GameUI() {
  const money = useGameStore((s) => s.money);
  const inventory = useGameStore((s) => s.inventory);
  const buildings = useGameStore((s) => s.buildings);
  const robots = useGameStore((s) => s.robots);
  const energy = useGameStore((s) => s.energy);
  const level = useGameStore((s) => s.level);
  const xp = useGameStore((s) => s.xp);
  const skillPoints = useGameStore((s) => s.skillPoints);
  const techs = useGameStore((s) => s.techs);
  const skills = useGameStore((s) => s.skills);
  const research = useGameStore((s) => s.research);
  const islandRadius = useGameStore((s) => s.islandRadius);
  const muted = useGameStore((s) => s.muted);
  const speed = useGameStore((s) => s.speed);
  const stats = useGameStore((s) => s.stats);
  const lastEnergyAt = useGameStore((s) => s.lastEnergyAt);

  const toggleMute = useGameStore((s) => s.toggleMute);
  const toggleSpeed = useGameStore((s) => s.toggleSpeed);
  const reset = useGameStore((s) => s.reset);
  const requestMarket = useGameStore((s) => s.requestMarket);
  const setSkillsOpen = useGameStore((s) => s.setSkillsOpen);
  const setTechOpen = useGameStore((s) => s.setTechOpen);
  const expandIsland = useGameStore((s) => s.expandIsland);
  const buyRobot = useGameStore((s) => s.buyRobot);
  const buyEnergy = useGameStore((s) => s.buyEnergy);

  const user = useAuthStore((s) => s.name) || useAuthStore((s) => s.user?.email) || '';
  const loggedIn = useAuthStore((s) => s.user);
  const setAuthOpen = useAuthStore((s) => s.setModalOpen);
  const cloudSync = useAuthStore((s) => s.cloudSync);
  const setCloudSync = useAuthStore((s) => s.setCloudSync);
  const lastSyncAt = useAuthStore((s) => s.lastSyncAt);
  const syncing = useAuthStore((s) => s.syncing);
  const syncNow = useAuthStore((s) => s.syncNow);
  const rename = useAuthStore((s) => s.rename);

  const [now, setNow] = useState(Date.now());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  useEffect(() => { setMuted(muted); }, [muted]);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const bon = computeBonuses(buildings, techs, skills, now);
  const mods = { supplyMul: bon.supplyMul, drawMul: bon.drawMul, batteryBonus: bon.batteryBonus };
  const supply = supplyOf(buildings, mods, now);
  const wants = new Set(buildings.map((b) => b.id));
  const grid = resolveGrid(buildings, mods, energy, 1, now, wants);
  const cap = maxEnergy(buildings, now, bon.batteryBonus);
  const stored = storedTotal(buildings);
  const need = xpNeed(level);
  const growCost = Math.round(expansionCost(islandRadius) * (1 - bon.expandDiscount));
  const canGrow = islandRadius < bon.maxRadius;
  const net = bon.income - bon.upkeep;
  const readyTechs = TECHS.filter((t) => !techs.includes(t.id) && t.req.every((r) => techs.includes(r))).length;

  return (
    <>
      <div className="hud-card hud-left">
        <div className="hud-title">🏭 FABRIKA <span>ONLINE</span></div>

        <div className="name-row">
          <span className="who">{loggedIn ? '👤 ' + (user || 'Игрок') : '🔐 Гость'}</span>
          {loggedIn ? (
            <>
              <span className="sync">{syncing ? '⏳' : lastSyncAt ? '☁️ ' + new Date(lastSyncAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '☁️'}</span>
              <button className="trade-btn" onClick={() => { setDraft(user); setEditing(true); }}>✎</button>
            </>
          ) : (
            <button className="trade-btn" onClick={() => { unlockAudio(); setAuthOpen(true); }}>Войти</button>
          )}
        </div>
        {editing && (
          <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
            <input className="name-edit" value={draft} maxLength={24} onChange={(e) => setDraft(e.target.value)} placeholder="Имя игрока" />
            <button className="trade-btn" onClick={() => { void rename(draft); setEditing(false); sfx.quest(); }}>OK</button>
          </div>
        )}

        <div className="hud-level">
          <span>⭐ Уровень {level}</span>
          <span className="hud-dim">{xp}/{need} XP</span>
        </div>
        <div className="bar small"><div className="bar-fill xp" style={{ width: Math.min(100, (xp / need) * 100) + '%' }} /></div>

        <div className="hud-money">💰 {Math.floor(money).toLocaleString('ru-RU')}</div>
        <div className="hud-dim" style={{ marginBottom: 6 }}>
          {net >= 0 ? '+' : ''}{net} 💰/мин · содержание {bon.upkeep} 💰/мин
        </div>

        <div className="pw-panel">
          <div className="pw-row">
            <span className="pw-supply">⚡ Выработка</span>
            <b className="pw-supply">{fmtW(grid.supply)}</b>
          </div>
          <div className="pw-row">
            <span className={grid.demand > grid.supply ? 'pw-deficit' : 'pw-demand'}>🔌 Потребление</span>
            <b className={grid.demand > grid.supply ? 'pw-deficit' : 'pw-demand'}>{fmtW(grid.demand)}</b>
          </div>
          <div className="pw-bar">
            <i className={grid.demand > grid.supply ? 'over' : 'load'} style={{ width: Math.min(100, grid.supply > 0 ? (grid.demand / grid.supply) * 100 : 100) + '%' }} />
          </div>
          <div className="pw-row">
            <span className="pw-batt">🔋 Батарея</span>
            <b className="pw-batt">{energy.toFixed(1)} / {cap} Вт·ч</b>
          </div>
          <div className="pw-bar"><i className="charge" style={{ width: (cap > 0 ? energy / cap : 0) * 100 + '%' }} /></div>
          {grid.demand > grid.supply
            ? <div className="pw-warn">⚠ Дефицит {fmtW(grid.demand - grid.supply)} — батарея разряжается, часть цехов встаёт. Строй генераторы.</div>
            : <div className="pw-note">Профицит {fmtW(grid.supply - grid.demand)} заряжает батарею.</div>}
          <button className="trade-btn" disabled={money < ENERGY_PACK.price || energy >= cap}
            onClick={() => { unlockAudio(); if (buyEnergy()) sfx.buy(); else sfx.error(); }}>
            🔋 Зарядить +{ENERGY_PACK.amount} Вт·ч · {ENERGY_PACK.price} 💰
          </button>
        </div>

        <div className="hud-robots">
          <span>🤖⛏️ {robots.filter((r) => r.kind === 'breaker').length}</span>
          <span>🤖📦 {robots.filter((r) => r.kind === 'hauler').length}</span>
          <span>🏭 {buildings.length}</span>
        </div>

        <div className="hud-actions">
          <button className="ctl" onClick={() => { unlockAudio(); toggleMute(); }}>{muted ? '🔇' : '🔊'}</button>
          <button className="ctl" onClick={() => { unlockAudio(); toggleSpeed(); }}>{speed}×</button>
          <button className="ctl danger" onClick={() => { unlockAudio(); if (window.confirm('Сбросить прогресс?')) reset(); }}>↺</button>
        </div>

        <button className="ctl tech-cta" style={{ width: '100%' }}
          onClick={() => { unlockAudio(); requestMarket(); }}>
          📡 РЫНОК · R
        </button>

        <button className={'ctl tech-cta' + (readyTechs > 0 && !research ? ' pulse' : research ? ' busy' : '')}
          onClick={() => { unlockAudio(); setTechOpen(true); sfx.open(); }}>
          🔬 ИССЛЕДОВАНИЯ {research ? '⏳' : readyTechs > 0 ? '· ' + readyTechs : ''}
        </button>

        <button className={'ctl skill-btn' + (skillPoints > 0 ? ' pulse' : '')} style={{ width: '100%', marginTop: 6 }}
          onClick={() => { unlockAudio(); setSkillsOpen(true); sfx.open(); }}>
          🎓 НАВЫКИ {skillPoints > 0 && <span className="badge-num">{skillPoints}</span>}
        </button>

        <div className="hud-territory">
          🗺 Радиус <b>{islandRadius}</b> / {bon.maxRadius}
          <button className="ctl grow-btn" style={{ width: '100%', marginTop: 5 }} disabled={!canGrow || money < growCost}
            onClick={() => { unlockAudio(); if (expandIsland()) sfx.level(); else sfx.error(); }}>
            {canGrow ? '+6 клеток · ' + growCost.toLocaleString('ru-RU') + ' 💰' : 'МАКСИМУМ'}
          </button>
        </div>

        <div className="hud-actions">
          {(['breaker', 'hauler'] as const).map((k) => {
            const count = robots.filter((r) => r.kind === k).length;
            const price = robotPrice(k, count);
            const max = count >= ROBOTS[k].max + bon.robotMax;
            return (
              <button key={k} className="ctl" disabled={max || money < price}
                onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}>
                {ROBOTS[k].badge} {max ? 'МАКС' : price + '💰'}
              </button>
            );
          })}
        </div>

        {loggedIn && (
          <div className="cloud-controls">
            <label className="cloud-toggle">
              <input type="checkbox" checked={cloudSync} onChange={(e) => setCloudSync(e.target.checked)} />
              Автосохранение каждые 15 с
            </label>
            <button className="trade-btn" disabled={syncing} onClick={() => { unlockAudio(); void syncNow(); }}>
              {syncing ? '⏳ Синхронизация…' : '💾 Сохранить сейчас'}
            </button>
          </div>
        )}
      </div>

      <div className="hud-card hud-right">
        <div className="inv-title">Рюкзак и склады</div>
        {TRADE_ITEMS.filter((it) => (inventory[it] ?? 0) + (stored[it] ?? 0) > 0).map((it) => (
          <div key={it} className="inv-row">
            <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
            <span>
              {(stored[it] ?? 0) > 0 && <span className="inv-stored">📦{stored[it]}</span>}
              <b>🎒{inventory[it] ?? 0}</b>
            </span>
          </div>
        ))}
        {TRADE_ITEMS.every((it) => (inventory[it] ?? 0) + (stored[it] ?? 0) === 0) && (
          <div className="hud-dim">Пока пусто — ломай узлы</div>
        )}
        <div className="inv-title">Статистика</div>
        <div className="inv-row"><span>💥 Разрушено</span><b>{stats.broken}</b></div>
        <div className="inv-row"><span>🏭 Произведено</span><b>{Object.values(stats.produced).reduce((a, b) => a + b, 0)}</b></div>
        <div className="inv-row"><span>📡 Экспорт</span><b>{stats.exported}</b></div>
        <div className="inv-row"><span>💰 Заработано</span><b>{stats.earned.toLocaleString('ru-RU')}</b></div>
        <div className="inv-row"><span>🔧 Содержание</span><b>{(stats.spentUpkeep ?? 0).toLocaleString('ru-RU')}</b></div>
        <div className="inv-title">Модификаторы</div>
        <div className="inv-row"><span>⚙️ Цеха</span><b>×{bon.prod.toFixed(2)}</b></div>
        <div className="inv-row"><span>⚡ Мощность</span><b>×{bon.supplyMul.toFixed(2)}</b></div>
        <div className="inv-row"><span>🔌 Расход</span><b>×{bon.drawMul.toFixed(2)}</b></div>
        <div className="inv-row"><span>🔬 Наука</span><b>×{bon.research.toFixed(2)}</b></div>
        <div className="inv-row"><span>🕳️ Тоннель</span><b>{bon.tunnelRange} кл.</b></div>
      </div>
    </>
  );
}