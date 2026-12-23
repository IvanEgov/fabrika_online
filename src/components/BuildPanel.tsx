import { storedTotal } from '../game/storage';
import { extraCost, extraCostLabel } from '../game/buildingCosts';
import { useState } from 'react';
import { useGameStore } from '../state/store';
import { BUILDINGS, RECIPES, ROBOTS, BELT, SPLITTER, SLOT_CAP } from '../game/config';
import { recipeText, robotPrice } from '../game/economy';
import { isStorage, slotCount, storageEnergy } from '../game/storage';
import { techEffects, buildingTech, TECH_BY_ID } from '../game/techs';
import { BUILDING_CATEGORIES, BUILDING_CATEGORY_MAP, type BuildingCategory } from '../game/buildingCategories';
import { DIR_ARROW } from '../game/grid';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, ItemType, RobotKind } from '../game/types';

export function BuildPanel() {
    const money = useGameStore((s) => s.money);
    const level = useGameStore((s) => s.level);
    const techs = useGameStore((s) => s.techs);
    const tool = useGameStore((s) => s.tool);
    const setTool = useGameStore((s) => s.setTool);
    const buildings = useGameStore((s) => s.buildings);
    const belts = useGameStore((s) => s.belts);
    const splitters = useGameStore((s) => s.splitters);
    const beltDir = useGameStore((s) => s.beltDir);
    const rotateBelt = useGameStore((s) => s.rotateBelt);
    const robots = useGameStore((s) => s.robots);
    const buyRobot = useGameStore((s) => s.buyRobot);
    const setTechOpen = useGameStore((s) => s.setTechOpen);
    const inventory = useGameStore((s) => s.inventory);
    const [activeCat, setActiveCat] = useState<BuildingCategory>('production');
    const [expanded, setExpanded] = useState(true);

    const kinds: RobotKind[] = ['breaker', 'hauler'];
    const flowLocked = level < BELT.unlockLevel;
    const beltCount = Object.keys(belts).length;
    const splitCount = Object.keys(splitters).length;
    const eff = techEffects(techs);

    const catBuildings = (Object.keys(BUILDINGS) as BuildingType[]).filter(
        (t) => BUILDING_CATEGORY_MAP[t] === activeCat
    );

    return (
        <div className={'build-panel-wrap' + (expanded ? '' : ' collapsed')}>
            {/* Кнопка сворачивания */}
            <button className="build-toggle" onClick={() => setExpanded(!expanded)}>
                {expanded ? '▼ Скрыть строительство' : '▲ Показать строительство'}
            </button>

            {expanded && (
                <>
                    {/* Вкладки категорий */}
                    <div className="build-categories">
                        {(Object.keys(BUILDING_CATEGORIES) as BuildingCategory[]).map((cat) => {
                            const meta = BUILDING_CATEGORIES[cat];
                            const count = buildings.filter((b) => BUILDING_CATEGORY_MAP[b.type] === cat).length;
                            return (
                                <button
                                    key={cat}
                                    className={'build-cat-btn' + (activeCat === cat ? ' active' : '')}
                                    style={activeCat === cat ? { borderColor: meta.color, color: meta.color } : undefined}
                                    title={meta.name}
                                    onClick={() => { unlockAudio(); setActiveCat(cat); sfx.rotate(); }}
                                >
                                    {meta.icon}
                                    {count > 0 && <span className="build-cat-count">{count}</span>}
                                </button>
                            );
                        })}
                    </div>

                    {/* Здания выбранной категории */}
                    <div className="build-panel">
                        {catBuildings.map((t) => {
                            const cfg = BUILDINGS[t];
                            const r = RECIPES[t];
                            const needTech = buildingTech(t);
                            const techLocked = !!needTech && !techs.includes(needTech);
                            const lvlLocked = !!cfg.unlockLevel && level < cfg.unlockLevel;
                            const locked = techLocked || lvlLocked;
                            const afford = money >= cfg.price;
                            const active = tool?.kind === 'build' && tool.type === t;
                            const count = buildings.filter((b) => b.type === t).length;
                            const store = isStorage(t);
                            const lockText = techLocked && needTech ? 'технология «' + TECH_BY_ID[needTech].name + '»' : 'ур. ' + cfg.unlockLevel;
                            const catMeta = BUILDING_CATEGORIES[BUILDING_CATEGORY_MAP[t]];
                            return (
                                <button
                                    key={t}
                                    className={'build-btn' + (active ? ' active' : '') + (locked ? ' locked' : '') + (store ? ' store' : '')}
                                    disabled={(!afford && !active) || locked}
                                    style={active ? { borderColor: catMeta.color } : undefined}
                                    title={locked ? 'Откроется: ' + lockText : store ? slotCount(t) + ' ячеек × ' + SLOT_CAP + ' шт · ⚡+' + storageEnergy(t) : r ? recipeText(r) : cfg.name}
                                    onClick={() => {
                                        unlockAudio();
                                        if (techLocked) { setTechOpen(true); sfx.open(); return; }
                                        setTool(active ? null : { kind: 'build', type: t });
                                    }}
                                >
                                    <div className="build-name">{locked ? '🔒' : cfg.icon} {cfg.name}{count > 0 ? <span className="build-count">×{count}</span> : null}</div>
                                    <div className="build-meta">
                                        {locked ? lockText : store ? slotCount(t) + '×' + SLOT_CAP + ' · 💰' + cfg.price : cfg.w + '×' + cfg.h + ' · 💰' + cfg.price}
                                    </div>
                                    {!locked && (() => {
                                        const ec = extraCost(t);
                                        if (!ec.frame && !ec.glue && !ec.tools) return null;

                                        const stored = storedTotal(buildings);
                                        const have = (it: ItemType) => (inventory[it] ?? 0) + (stored[it] ?? 0);

                                        const parts: React.ReactNode[] = [];
                                        if (ec.frame) parts.push(
                                            <span key="f" style={{ color: have('frame') >= ec.frame ? '#7ef0b2' : '#ff8a8a' }}>
                                                {ec.frame}🪜
                                            </span>,
                                        );
                                        if (ec.glue) parts.push(
                                            <span key="g" style={{ color: have('glue') >= ec.glue ? '#7ef0b2' : '#ff8a8a' }}>
                                                {ec.glue}🩹
                                            </span>,
                                        );
                                        if (ec.tools) parts.push(
                                            <span key="t" style={{ color: have('tools') >= ec.tools ? '#7ef0b2' : '#ff8a8a' }}>
                                                {ec.tools}🛠️
                                            </span>,
                                        );

                                        return (
                                            <div className="build-meta" style={{ display: 'flex', gap: 6, justifyContent: 'center', marginTop: 2 }}>
                                                {parts}
                                            </div>
                                        );
                                    })()}
                                </button>
                            );
                        })}

                        {/* Ленты и тройники — только в категории "Производство" */}
                        {activeCat === 'production' && (
                            <>
                                <span className="build-sep" />
                                <button
                                    className={'build-btn belt' + (tool?.kind === 'belt' ? ' active' : '') + (flowLocked ? ' locked' : '')}
                                    disabled={flowLocked || (money < BELT.price && tool?.kind !== 'belt')}
                                    title={flowLocked ? 'Откроется на уровне ' + BELT.unlockLevel : 'Тяни мышкой — лента прокладывается по пути. F — поворот.'}
                                    onClick={() => { unlockAudio(); setTool(tool?.kind === 'belt' ? null : { kind: 'belt' }); }}
                                >
                                    <div className="build-name">🔗 Лента{beltCount > 0 ? <span className="build-count">×{beltCount}</span> : null}</div>
                                    <div className="build-meta">{flowLocked ? 'ур. ' + BELT.unlockLevel : '💰' + BELT.price + ' · ' + DIR_ARROW[beltDir]}</div>
                                </button>

                                <button
                                    className={'build-btn splitter' + (tool?.kind === 'splitter' ? ' active' : '') + (flowLocked ? ' locked' : '')}
                                    disabled={flowLocked || (money < SPLITTER.price && tool?.kind !== 'splitter')}
                                    title={flowLocked ? 'Откроется на уровне ' + SPLITTER.unlockLevel : 'Тройник: один вход, три выхода с фильтрами.'}
                                    onClick={() => { unlockAudio(); setTool(tool?.kind === 'splitter' ? null : { kind: 'splitter' }); }}
                                >
                                    <div className="build-name">🔀 Тройник{splitCount > 0 ? <span className="build-count">×{splitCount}</span> : null}</div>
                                    <div className="build-meta">{flowLocked ? 'ур. ' + SPLITTER.unlockLevel : '💰' + SPLITTER.price + ' · ' + DIR_ARROW[beltDir]}</div>
                                </button>

                                {(tool?.kind === 'belt' || tool?.kind === 'splitter') && (
                                    <button className="build-btn rotate" onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }} title="Повернуть (F)">
                                        <div className="build-name">{DIR_ARROW[beltDir]} Поворот</div>
                                        <div className="build-meta">клавиша F</div>
                                    </button>
                                )}
                            </>
                        )}

                        {/* Снос — всегда виден */}
                        <button
                            className={'build-btn demolish' + (tool?.kind === 'demolish' ? ' active' : '')}
                            title="Снести ленту, тройник или здание (X)"
                            onClick={() => { unlockAudio(); setTool(tool?.kind === 'demolish' ? null : { kind: 'demolish' }); }}
                        >
                            <div className="build-name">🗑 Снос</div>
                            <div className="build-meta">возврат 50%</div>
                        </button>

                        {/* Роботы — в категории "Логистика" или всегда */}
                        {(activeCat === 'production') && (
                            <>
                                <span className="build-sep" />
                                {kinds.map((k) => {
                                    const cfg = ROBOTS[k];
                                    const count = robots.filter((r) => r.kind === k).length;
                                    const max = count >= cfg.max + eff.robotMaxBonus;
                                    const price = robotPrice(k, count);
                                    return (
                                        <button
                                            key={k}
                                            className={'build-btn robot ' + k}
                                            disabled={max || money < price}
                                            title={k === 'breaker' ? 'Ломает узлы' : 'Носит ресурсы'}
                                            onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}
                                        >
                                            <div className="build-name">{cfg.badge} {cfg.name}{count > 0 ? <span className="build-count">×{count}</span> : null}</div>
                                            <div className="build-meta">{max ? 'МАКС ' + (cfg.max + eff.robotMaxBonus) : '💰' + price}</div>
                                        </button>
                                    );
                                })}
                            </>
                        )}

                        {tool && (
                            <div className="build-hint">
                                {tool.kind === 'belt' ? 'Тяни ЛКМ — прокладка' : tool.kind === 'splitter' ? 'ЛКМ — поставить тройник' : tool.kind === 'demolish' ? 'ЛКМ — снести' : 'ЛКМ — поставить'}
                                <br />ПКМ / Esc — отмена
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}