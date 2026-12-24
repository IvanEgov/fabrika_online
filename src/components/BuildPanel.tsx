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

type Tab = BuildingCategory | 'flow' | 'robots';

const TABS: { id: Tab; icon: string; name: string; color: string }[] = [
    { id: 'flow', icon: '🔗', name: 'Лента', color: '#4fd1c5' },
    { id: 'extract', icon: '⛏️', name: 'Добыча', color: BUILDING_CATEGORIES.extract.color },
    { id: 'production', icon: '🏭', name: 'Цеха', color: BUILDING_CATEGORIES.production.color },
    { id: 'storage', icon: '📦', name: 'Склады', color: BUILDING_CATEGORIES.storage.color },
    { id: 'energy', icon: '⚡', name: 'Энергия', color: BUILDING_CATEGORIES.energy.color },
    { id: 'science', icon: '🔬', name: 'Наука', color: BUILDING_CATEGORIES.science.color },
    { id: 'defense', icon: '🛡️', name: 'Оборона', color: BUILDING_CATEGORIES.defense.color },
    { id: 'decor', icon: '🌸', name: 'Декор', color: BUILDING_CATEGORIES.decor.color },
    { id: 'special', icon: '🌟', name: 'Особые', color: BUILDING_CATEGORIES.special.color },
    { id: 'robots', icon: '🤖', name: 'Роботы', color: '#63b3ed' },
];

export function BuildPanel() {
    const [collapsed, setCollapsed] = useState(false);
    const [tab, setTab] = useState<Tab>('flow');

    const money = useGameStore((s) => s.money);
    const level = useGameStore((s) => s.level);
    const tool = useGameStore((s) => s.tool);
    const beltDir = useGameStore((s) => s.beltDir);
    const buildings = useGameStore((s) => s.buildings);
    const inventory = useGameStore((s) => s.inventory);
    const robots = useGameStore((s) => s.robots);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const belts = useGameStore((s) => s.belts);
    const splitters = useGameStore((s) => s.splitters);
    const tunnels = useGameStore((s) => s.tunnels);
    const tunnelDraft = useGameStore((s) => s.tunnelDraft);
    const setTool = useGameStore((s) => s.setTool);
    const rotateBelt = useGameStore((s) => s.rotateBelt);
    const buyRobot = useGameStore((s) => s.buyRobot);
    const setTechOpen = useGameStore((s) => s.setTechOpen);

    const bon = computeBonuses(buildings, techs, skills, Date.now());
    const stored = storedTotal(buildings);
    const have = (it: ItemType) => (inventory[it] ?? 0) + (stored[it] ?? 0);
    const tunnelUnlocked = techs.includes('mechanics');
    const flowCount = Object.keys(belts).length + Object.keys(splitters).length + Object.keys(tunnels).length;

    const list = tab === 'flow' || tab === 'robots'
        ? [] as BuildingType[]
        : (Object.keys(BUILDINGS) as BuildingType[]).filter((t) => BUILDING_CATEGORY_MAP[t] === tab);

    const countOf = (id: Tab): number => {
        if (id === 'flow') return flowCount;
        if (id === 'robots') return robots.length;
        return buildings.filter((b) => BUILDING_CATEGORY_MAP[b.type] === id).length;
    };

    const pickFlow = (kind: 'belt' | 'splitter' | 'tunnel' | 'demolish') => {
        unlockAudio();
        const active = tool?.kind === kind;
        setTool(active ? null : ({ kind } as const));
        sfx.rotate();
    };

    return (
        <div className={'build-panel-wrap' + (collapsed ? ' collapsed' : '')}>
            <button className="build-toggle" onClick={() => { unlockAudio(); setCollapsed(!collapsed); sfx.rotate(); }}>
                {collapsed ? '▲ Стройка' : '▼ Скрыть'}
            </button>

            <div className="build-categories">
                {TABS.map((c) => {
                    const count = countOf(c.id);
                    return (
                        <button key={c.id}
                            className={'build-cat-btn' + (tab === c.id ? ' active' : '')}
                            style={tab === c.id ? { borderColor: c.color } : undefined}
                            title={c.name}
                            onClick={() => { unlockAudio(); setTab(c.id); sfx.rotate(); }}>
                            {c.icon}
                            {count > 0 && <span className="build-cat-count">{count}</span>}
                        </button>
                    );
                })}
                <div className="build-sep" />
                <button className={'build-cat-btn' + (tool?.kind === 'demolish' ? ' active' : '')}
                    style={tool?.kind === 'demolish' ? { borderColor: '#ff8a8a' } : undefined}
                    title="Снос · X"
                    onClick={() => pickFlow('demolish')}>
                    🗑
                </button>
            </div>

            <div className="build-panel">
                {tab === 'flow' && (
                    <>
                        <button className={'build-btn belt' + (tool?.kind === 'belt' ? ' active' : '')}
                            disabled={level < BELT.unlockLevel || money < BELT.price}
                            onClick={() => pickFlow('belt')}>
                            <div className="build-name">🔗 Лента</div>
                            <div className="build-meta">
                                {level < BELT.unlockLevel ? 'ур. ' + BELT.unlockLevel : BELT.price + '💰 · ' + DIR_ARROW[beltDir]}
                            </div>
                        </button>

                        <button className={'build-btn splitter' + (tool?.kind === 'splitter' ? ' active' : '')}
                            disabled={level < SPLITTER.unlockLevel || money < SPLITTER.price}
                            onClick={() => pickFlow('splitter')}>
                            <div className="build-name">🔀 Тройник</div>
                            <div className="build-meta">
                                {level < SPLITTER.unlockLevel ? 'ур. ' + SPLITTER.unlockLevel : SPLITTER.price + '💰 · 3 выхода'}
                            </div>
                        </button>

                        <button className={'build-btn splitter' + (tool?.kind === 'tunnel' ? ' active' : '')}
                            disabled={!tunnelUnlocked || money < TUNNEL.price}
                            title="Подземный тоннель — проходит под зданиями и лентами"
                            onClick={() => pickFlow('tunnel')}>
                            <div className="build-name">🕳️ Тоннель</div>
                            <div className="build-meta">
                                {tunnelUnlocked ? TUNNEL.price + '💰 · ' + bon.tunnelRange + ' кл.' : '🔬 Механика'}
                            </div>
                        </button>

                        <button className="build-btn rotate" onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>
                            <div className="build-name">{DIR_ARROW[beltDir]} Поворот</div>
                            <div className="build-meta">F</div>
                        </button>

                        <button className={'build-btn demolish' + (tool?.kind === 'demolish' ? ' active' : '')}
                            onClick={() => pickFlow('demolish')}>
                            <div className="build-name">🗑 Снос</div>
                            <div className="build-meta">X · возврат 50%</div>
                        </button>

                        <div className="tun-hint">
                            {tool?.kind === 'tunnel'
                                ? tunnelDraft
                                    ? 'Вход отмечен — кликни конец тоннеля по прямой в пределах ' + bon.tunnelRange + ' клеток.'
                                    : 'Кликни вход, затем выход: по прямой до ' + bon.tunnelRange + ' клеток, под землёй.'
                                : 'Лента берёт груз со спины и везёт вперёд. Тройник делит поток на 3 стороны с фильтрами. Тоннель проходит под постройками.'}
                            {' '}Проложено: {Object.keys(belts).length} лент · {Object.keys(splitters).length} тройников · {Object.keys(tunnels).length} тоннелей
                        </div>
                    </>
                )}

                {tab === 'robots' && (
                    <>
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
                                    <div className="build-meta">
                                        {k === 'breaker' ? 'ломает узлы' : 'носит груз · ' + (cfg.carry + bon.carry)}
                                    </div>
                                </button>
                            );
                        })}
                        <button className="build-btn locked" disabled title="Появится с механикой рейдов">
                            <div className="build-name">🔒 Воины</div>
                            <div className="build-meta">скоро · защита от рейдов</div>
                        </button>
                        <div className="tun-hint">
                            Лимит роботов: {ROBOTS.breaker.max + bon.robotMax} разрушителей и {ROBOTS.hauler.max + bon.robotMax} носильщиков.
                            Поднимается Казармами, Логистикой, Робототехникой и навыками.
                        </div>
                    </>
                )}

                {tab !== 'flow' && tab !== 'robots' && list.map((t) => {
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
                    const outIcons = r ? (Object.keys(r.out) as ItemType[]).map((k) => ITEMS_ICON(k)).join('') : '';
                    return (
                        <button key={t}
                            className={'build-btn' + (active ? ' active' : '') + (locked ? ' locked' : '') + (isStorage(t) ? ' store' : '')}
                            disabled={locked || (!active && (money < price || short))}
                            title={r ? recipeText(r) : cfg.name}
                            onClick={() => {
                                unlockAudio();
                                if (techLocked) { setTechOpen(true); sfx.open(); return; }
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

                {tool?.kind === 'build' && <div className="build-hint">ЛКМ — поставить · ПКМ или Esc — отмена</div>}
            </div>
        </div>
    );
}

function ITEMS_ICON(k: ItemType): string {
    return ITEM_ICONS[k] ?? '📦';
}

const ITEM_ICONS: Partial<Record<ItemType, string>> = {
    wood: '🌲', stone: '🪨', iron: '⛏️', food: '🍎', water: '💧', animal: '🐇',
    coal: '⚫', oil: '🛢️', uranium: '☢️', plank: '🟫', brick: '🧱', acid: '⚗️',
    glass: '🔷', fertilizer: '🌿', glue: '🩹', frame: '🔲', ingot: '🔩', steel: '🏗️',
    tools: '🛠️', plastic: '🧴', circuit: '💠', chip: '💾', nanite: '🔮', car: '🚗',
    plane: '✈️', ammo: '🎯',
};