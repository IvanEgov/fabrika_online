import { useState } from 'react';
import { useGameStore } from '../state/store';
import { BUILDINGS, RECIPES, ROBOTS, BELT, SPLITTER, TUNNEL } from '../game/config';
import { recipeText, robotPrice } from '../game/economy';
import { isStorage, slotCount, storedTotal } from '../game/storage';
import { computeBonuses } from '../game/bonuses';
import { extraCost } from '../game/buildingCosts';
import { buildingTech, TECH_BY_ID } from '../game/techs';
import { BUILDING_CATEGORIES, BUILDING_CATEGORY_MAP } from '../game/buildingCategories';
import type { BuildingCategory } from '../game/buildingCategories';
import { DIR_ARROW } from '../game/grid';
import { fmtW } from '../game/power';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, ItemType, RobotKind } from '../game/types';
import './ui-extras.css';

const ORDER: BuildingCategory[] = ['extract', 'production', 'storage', 'energy', 'science', 'defense', 'decor', 'special'];

export function BuildPanel() {
    const [collapsed, setCollapsed] = useState(false);
    const [cat, setCat] = useState<BuildingCategory>('extract');

    const money = useGameStore((s) => s.money);
    const level = useGameStore((s) => s.level);
    const tool = useGameStore((s) => s.tool);
    const beltDir = useGameStore((s) => s.beltDir);
    const buildings = useGameStore((s) => s.buildings);
    const inventory = useGameStore((s) => s.inventory);
    const robots = useGameStore((s) => s.robots);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const tunnels = useGameStore((s) => s.tunnels);
    const tunnelDraft = useGameStore((s) => s.tunnelDraft);
    const setTool = useGameStore((s) => s.setTool);
    const rotateBelt = useGameStore((s) => s.rotateBelt);
    const buyRobot = useGameStore((s) => s.buyRobot);

    const bon = computeBonuses(buildings, techs, skills, Date.now());
    const stored = storedTotal(buildings);
    const have = (it: ItemType) => (inventory[it] ?? 0) + (stored[it] ?? 0);
    const list = (Object.keys(BUILDINGS) as BuildingType[]).filter((t) => BUILDING_CATEGORY_MAP[t] === cat);
    const tunnelUnlocked = techs.includes('mechanics');

    return (
        <div className={'build-panel-wrap' + (collapsed ? ' collapsed' : '')}>
            <button className="build-toggle" onClick={() => { unlockAudio(); setCollapsed(!collapsed); sfx.rotate(); }}>
                {collapsed ? '▲ Стройка' : '▼ Скрыть'}
            </button>

            <div className="build-categories">
                {ORDER.map((c) => {
                    const meta = BUILDING_CATEGORIES[c];
                    const count = buildings.filter((b) => BUILDING_CATEGORY_MAP[b.type] === c).length;
                    return (
                        <button key={c} className={'build-cat-btn' + (cat === c ? ' active' : '')}
                            style={cat === c ? { borderColor: meta.color } : undefined}
                            title={meta.name}
                            onClick={() => { unlockAudio(); setCat(c); sfx.rotate(); }}>
                            {meta.icon}
                            {count > 0 && <span className="build-cat-count">{count}</span>}
                        </button>
                    );
                })}
            </div>

            <div className="build-panel">
                <button className={'build-btn belt' + (tool?.kind === 'belt' ? ' active' : '')}
                    disabled={level < BELT.unlockLevel || money < BELT.price}
                    onClick={() => { unlockAudio(); setTool(tool?.kind === 'belt' ? null : { kind: 'belt' }); sfx.rotate(); }}>
                    <div className="build-name">🔗 Лента</div>
                    <div className="build-meta">{level < BELT.unlockLevel ? 'ур. ' + BELT.unlockLevel : BELT.price + '💰 · ' + DIR_ARROW[beltDir]}</div>
                </button>

                <button className={'build-btn splitter' + (tool?.kind === 'splitter' ? ' active' : '')}
                    disabled={level < SPLITTER.unlockLevel || money < SPLITTER.price}
                    onClick={() => { unlockAudio(); setTool(tool?.kind === 'splitter' ? null : { kind: 'splitter' }); sfx.rotate(); }}>
                    <div className="build-name">🔀 Тройник</div>
                    <div className="build-meta">{level < SPLITTER.unlockLevel ? 'ур. ' + SPLITTER.unlockLevel : SPLITTER.price + '💰'}</div>
                </button>

                <button className={'build-btn splitter' + (tool?.kind === 'tunnel' ? ' active' : '')}
                    disabled={!tunnelUnlocked || money < TUNNEL.price}
                    title="Подземный тоннель: проходит под зданиями и лентами"
                    onClick={() => { unlockAudio(); setTool(tool?.kind === 'tunnel' ? null : { kind: 'tunnel' }); sfx.rotate(); }}>
                    <div className="build-name">🕳️ Тоннель</div>
                    <div className="build-meta">{tunnelUnlocked ? TUNNEL.price + '💰 · ' + bon.tunnelRange + ' кл.' : '🔬 Механика'}</div>
                </button>

                <button className="build-btn rotate" onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>
                    <div className="build-name">{DIR_ARROW[beltDir]} Поворот</div>
                    <div className="build-meta">F</div>
                </button>

                <button className={'build-btn demolish' + (tool?.kind === 'demolish' ? ' active' : '')}
                    onClick={() => { unlockAudio(); setTool(tool?.kind === 'demolish' ? null : { kind: 'demolish' }); sfx.rotate(); }}>
                    <div className="build-name">🗑 Снос</div>
                    <div className="build-meta">X · возврат 50%</div>
                </button>

                <div className="build-sep" />

                {list.map((t) => {
                    const cfg = BUILDINGS[t];
                    const r = RECIPES[t];
                    const gate = buildingTech(t);
                    const techLocked = !!gate && !techs.includes(gate);
                    const lvlLocked = !!cfg.unlockLevel && level < cfg.unlockLevel;
                    const locked = techLocked || lvlLocked;
                    const price = Math.round(cfg.price * (1 - bon.buildDiscount));
                    const active = tool?.kind === 'build' && tool.type === t;
                    const count = buildings.filter((b) => b.type === t).length;
                    const ec = extraCost(t);
                    const short = have('frame') < ec.frame || have('glue') < ec.glue || have('tools') < ec.tools;
                    const lockText = techLocked && gate ? '🔬 ' + TECH_BY_ID[gate].name : 'ур. ' + cfg.unlockLevel;
                    const outIcons = r ? (Object.keys(r.out) as ItemType[]).map((k) => k).join('') : '';
                    return (
                        <button key={t}
                            className={'build-btn' + (active ? ' active' : '') + (locked ? ' locked' : '') + (isStorage(t) ? ' store' : '')}
                            disabled={locked || (!active && (money < price || short))}
                            title={r ? recipeText(r) : cfg.name}
                            onClick={() => {
                                unlockAudio();
                                if (techLocked) { useGameStore.getState().setTechOpen(true); sfx.open(); return; }
                                setTool(active ? null : { kind: 'build', type: t });
                                sfx.rotate();
                            }}>
                            <div className="build-name">
                                {locked ? '🔒' : cfg.icon} {cfg.name}
                                {count > 0 && <span className="build-count">×{count}</span>}
                            </div>
                            <div className="build-meta">
                                {locked ? lockText
                                    : isStorage(t) ? slotCount(t) + '×' + bon.slotCap + ' · ' + price + '💰'
                                        : price + '💰 · ' + cfg.w + '×' + cfg.h + (r ? ' · ' + fmtW(r.power) : '')}
                            </div>
                            {!locked && (ec.frame > 0 || ec.glue > 0 || ec.tools > 0) && (
                                <div className="build-meta" style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                                    {ec.frame > 0 && <span style={{ color: have('frame') >= ec.frame ? '#7ef0b2' : '#ff8a8a' }}>{ec.frame}🔲</span>}
                                    {ec.glue > 0 && <span style={{ color: have('glue') >= ec.glue ? '#7ef0b2' : '#ff8a8a' }}>{ec.glue}🩹</span>}
                                    {ec.tools > 0 && <span style={{ color: have('tools') >= ec.tools ? '#7ef0b2' : '#ff8a8a' }}>{ec.tools}🛠️</span>}
                                </div>
                            )}
                            {!locked && outIcons && <div className="build-meta">→ {outIcons}</div>}
                        </button>
                    );
                })}

                <div className="build-sep" />

                {(['breaker', 'hauler'] as RobotKind[]).map((k) => {
                    const cfg = ROBOTS[k];
                    const count = robots.filter((r) => r.kind === k).length;
                    const max = count >= cfg.max + bon.robotMax;
                    const price = robotPrice(k, count);
                    return (
                        <button key={k} className={'build-btn robot ' + k} disabled={max || money < price}
                            onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}>
                            <div className="build-name">{cfg.badge} {cfg.name}{count > 0 ? ' ×' + count : ''}</div>
                            <div className="build-meta">{max ? 'МАКСИМУМ' : price + ' 💰'}</div>
                        </button>
                    );
                })}

                {tool?.kind === 'tunnel' && (
                    <div className="tun-hint">
                        {tunnelDraft
                            ? 'Вход отмечен. Кликни конец тоннеля по прямой в пределах ' + bon.tunnelRange + ' клеток.'
                            : 'Кликни вход тоннеля, затем выход — по прямой до ' + bon.tunnelRange + ' клеток. Проходит под зданиями и лентами.'}
                        {' '}Тоннелей: {Object.keys(tunnels).length}
                    </div>
                )}
                {tool?.kind === 'build' && <div className="build-hint">ЛКМ — поставить · ПКМ или Esc — отмена</div>}
            </div>
        </div>
    );
}