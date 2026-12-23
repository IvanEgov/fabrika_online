import { useEffect, useMemo, useState } from 'react';
import { useGameStore, availableOf } from '../state/store';
import { ITEMS, RECIPES, BUILDINGS, RESOURCE_TYPES } from '../game/config';
import { recipeText } from '../game/economy';
import { computeBonuses } from '../game/bonuses';
import { TECHS, TECH_BY_ID, TIER_META, techReady, techCostItems, buildingTech } from '../game/techs';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, ItemType, ResourceType, Tech, TechId } from '../game/types';

const COL_W = 196;
const COL_GAP = 52;
const NODE_H = 82;
const ROW_GAP = 16;
const TIERS = 7;
const ROWS = 7;
const BOARD_W = TIERS * COL_W + (TIERS - 1) * COL_GAP;
const BOARD_H = ROWS * NODE_H + (ROWS - 1) * ROW_GAP;

const nx = (t: Tech) => t.tier * (COL_W + COL_GAP);
const ny = (t: Tech) => t.slot * (NODE_H + ROW_GAP);

type Status = 'done' | 'active' | 'ready' | 'locked';

function statusOf(t: Tech, done: TechId[], active: TechId | null): Status {
    if (done.includes(t.id)) return 'done';
    if (active === t.id) return 'active';
    return techReady(t.id, done) ? 'ready' : 'locked';
}

function producerOf(item: ItemType): BuildingType | null {
    for (const t of Object.keys(RECIPES) as BuildingType[]) {
        const r = RECIPES[t];
        if (r && (r.out[item] ?? 0) > 0) return t;
    }
    return null;
}

export function TechTree() {
    const open = useGameStore((s) => s.techOpen);
    const setOpen = useGameStore((s) => s.setTechOpen);
    const techs = useGameStore((s) => s.techs);
    const research = useGameStore((s) => s.research);
    const money = useGameStore((s) => s.money);
    const inventory = useGameStore((s) => s.inventory);
    const buildings = useGameStore((s) => s.buildings);
    const skills = useGameStore((s) => s.skills);
    const level = useGameStore((s) => s.level);
    const start = useGameStore((s) => s.startResearch);
    const setTool = useGameStore((s) => s.setTool);
    const setMode = useGameStore((s) => s.setMode);
    const requestMarket = useGameStore((s) => s.requestMarket);

    const [pick, setPick] = useState<TechId>('fire');
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        if (!open) return;
        const id = setInterval(() => setNow(Date.now()), 250);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => { clearInterval(id); window.removeEventListener('keydown', onKey); };
    }, [open, setOpen]);

    const avail = useMemo(() => availableOf({ inventory, buildings }), [inventory, buildings]);
    const bon = useMemo(() => computeBonuses(buildings, techs, skills, now), [buildings, techs, skills, now]);

    useEffect(() => {
        if (!open) return;
        if (research) { setPick(research.id); return; }
        const next = TECHS.find((t) => !techs.includes(t.id) && techReady(t.id, techs));
        if (next) setPick(next.id);
    }, [open, research, techs]);

    if (!open) return null;

    const activeId = research ? research.id : null;
    const prog = research ? Math.min(1, (now - research.startedAt) / research.ms) : 0;
    const left = research ? Math.max(0, Math.ceil((research.startedAt + research.ms - now) / 1000)) : 0;

    const sel: Tech = TECH_BY_ID[pick] ?? TECHS[0];
    const selStatus = statusOf(sel, techs, activeId);
    const items = techCostItems(sel);
    const discount = Math.min(0.5, (skills.research_fund ?? 0) * 0.04);
    const selPrice = Math.round(sel.money * (1 - discount));
    const selMs = Math.max(3000, sel.ms / bon.research);
    const missingMoney = money < selPrice;
    const missingItems = items.filter((it) => avail[it] < (sel.cost[it] ?? 0));
    const canStart = selStatus === 'ready' && !research && !missingMoney && missingItems.length === 0;
    const meta = TIER_META[sel.tier] ?? TIER_META[0];

    const goBuild = (type: BuildingType) => {
        unlockAudio();
        setTool({ kind: 'build', type });
        setOpen(false);
        sfx.place();
    };
    const goBreak = () => {
        unlockAudio();
        setMode('break');
        setTool(null);
        setOpen(false);
        sfx.open();
    };
    const goTech = (id: TechId) => { unlockAudio(); setPick(id); sfx.rotate(); };
    const goMarket = () => { unlockAudio(); requestMarket(); setOpen(false); };

    return (
        <div className="modal-scrim tech-scrim" onClick={() => setOpen(false)}>
            <div className="tech-modal" onClick={(e) => e.stopPropagation()}>
                <div className="tech-head">
                    <div>
                        <div className="tech-title">🔬 ДЕРЕВО ИССЛЕДОВАНИЙ</div>
                        <div className="tech-sub">
                            Изучено {techs.length}/{TECHS.length} · скорость науки ×{bon.research.toFixed(2)}
                            {discount > 0 ? ' · скидка ' + Math.round(discount * 100) + '%' : ''} · технология стоит монет <b>и материалов</b>
                        </div>
                    </div>
                    <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                </div>

                <div className={'tech-progress' + (research ? ' on' : '')}>
                    {research && TECH_BY_ID[research.id] ? (
                        <>
                            <span className="tech-progress-icon">{TECH_BY_ID[research.id].icon}</span>
                            <div className="tech-progress-body">
                                <div className="tech-progress-name">
                                    Изучается: <b>{TECH_BY_ID[research.id].name}</b> · осталось {left}с
                                </div>
                                <div className="bar"><div className="bar-fill research" style={{ width: prog * 100 + '%' }} /></div>
                            </div>
                        </>
                    ) : (
                        <span className="tech-progress-idle">Лаборатория свободна — выбери технологию на схеме · клавиша C</span>
                    )}
                </div>

                <div className="tech-body">
                    <div className="tech-scroll">
                        <div className="tech-board" style={{ width: BOARD_W, height: BOARD_H }}>
                            <svg className="tech-links" width={BOARD_W} height={BOARD_H}>
                                {TECHS.map((t) =>
                                    t.req.map((rid: TechId) => {
                                        const r = TECH_BY_ID[rid];
                                        if (!r) return null;
                                        const x1 = nx(r) + COL_W;
                                        const y1 = ny(r) + NODE_H / 2;
                                        const x2 = nx(t);
                                        const y2 = ny(t) + NODE_H / 2;
                                        const mid = (x1 + x2) / 2;
                                        const lit = techs.includes(rid);
                                        const flowing = lit && activeId === t.id;
                                        const col = (TIER_META[t.tier] ?? TIER_META[0]).color;
                                        return (
                                            <path
                                                key={rid + '-' + t.id}
                                                d={'M ' + x1 + ' ' + y1 + ' C ' + mid + ' ' + y1 + ', ' + mid + ' ' + y2 + ', ' + x2 + ' ' + y2}
                                                className={'tech-link' + (lit ? ' lit' : '') + (flowing ? ' flowing' : '')}
                                                style={lit ? { stroke: col, color: col } : undefined}
                                            />
                                        );
                                    }).filter(Boolean),
                                )}
                            </svg>

                            {TIER_META.map((m, i) => (
                                <div key={m.name} className="tech-tier-label" style={{ left: i * (COL_W + COL_GAP), width: COL_W, color: m.color }}>
                                    {m.name}
                                </div>
                            ))}

                            {TECHS.map((t) => {
                                const st = statusOf(t, techs, activeId);
                                const tm = TIER_META[t.tier] ?? TIER_META[0];
                                const isPick = pick === t.id;
                                const price = Math.round(t.money * (1 - discount));
                                return (
                                    <button
                                        key={t.id}
                                        className={'tech-node ' + st + (isPick ? ' pick' : '')}
                                        style={{
                                            left: nx(t), top: ny(t), width: COL_W, height: NODE_H,
                                            borderColor: st === 'locked' ? undefined : tm.color,
                                            boxShadow: st === 'done' ? '0 0 18px ' + tm.glow : isPick ? '0 0 0 2px ' + tm.color : undefined,
                                        }}
                                        onClick={() => { unlockAudio(); setPick(t.id); sfx.rotate(); }}
                                    >
                                        <span className="tech-node-icon" style={{ background: tm.glow }}>{t.icon}</span>
                                        <span className="tech-node-body">
                                            <span className="tech-node-name">{t.name}</span>
                                            <span className="tech-node-cost">
                                                <span className={money < price && st === 'ready' ? 'short' : ''}>{price}💰</span>
                                                {techCostItems(t).map((it) => (
                                                    <span key={it} className={avail[it] < (t.cost[it] ?? 0) && st === 'ready' ? 'short' : ''}>
                                                        {t.cost[it]}{ITEMS[it].icon}
                                                    </span>
                                                ))}
                                            </span>
                                        </span>
                                        <span className="tech-node-mark">
                                            {st === 'done' ? '✓' : st === 'active' ? '⏳' : st === 'locked' ? '🔒' : ''}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <aside className="tech-detail" style={{ borderColor: meta.color }}>
                        <div className="tech-detail-head">
                            <span className="tech-detail-icon" style={{ background: meta.glow }}>{sel.icon}</span>
                            <div>
                                <div className="tech-detail-name">{sel.name}</div>
                                <div className="tech-detail-tier" style={{ color: meta.color }}>{meta.name}</div>
                            </div>
                        </div>

                        <p className="tech-desc">{sel.desc}</p>

                        <div className="tech-block-title">Даёт</div>
                        <ul className="tech-effects">
                            {sel.effects.map((e) => <li key={e}>{e}</li>)}
                        </ul>

                        {sel.req.length > 0 && (
                            <>
                                <div className="tech-block-title">Требует изученным</div>
                                <div className="tech-chips">
                                    {sel.req.map((r: TechId) => (
                                        <button
                                            key={r}
                                            className={'tech-chip' + (techs.includes(r) ? ' ok' : '')}
                                            onClick={() => goTech(r)}
                                            title="Показать эту технологию"
                                        >
                                            {TECH_BY_ID[r].icon} {TECH_BY_ID[r].name}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}

                        <div className="tech-block-title">Стоимость · есть / нужно</div>
                        <div className="tech-costs">
                            <div className={'tech-cost-row' + (missingMoney ? ' short' : '')}>
                                <span>💰 Монеты</span>
                                <b>{Math.floor(money).toLocaleString('ru-RU')} / {selPrice.toLocaleString('ru-RU')}</b>
                            </div>
                            {items.map((it) => {
                                const need = sel.cost[it] ?? 0;
                                const have = avail[it];
                                return (
                                    <div key={it} className={'tech-cost-row' + (have < need ? ' short' : '')}>
                                        <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
                                        <b>{have} / {need}</b>
                                    </div>
                                );
                            })}
                        </div>

                        {selStatus !== 'done' && (missingItems.length > 0 || missingMoney) && (
                            <>
                                <div className="tech-block-title">Где взять недостающее</div>
                                <div className="tech-chains">
                                    {missingMoney && (
                                        <div className="tech-chain">
                                            <div className="tech-chain-head">
                                                <span>💰 Не хватает {Math.ceil(selPrice - money).toLocaleString('ru-RU')}</span>
                                            </div>
                                            <div className="tech-chain-recipe">Продай продукцию — дороже всего 🚗, ✈️, 🔮 и 💾</div>
                                            <button className="tech-chain-btn" onClick={goMarket}>📡 На рынок</button>
                                        </div>
                                    )}
                                    {missingItems.map((it) => {
                                        const need = sel.cost[it] ?? 0;
                                        const short = need - avail[it];
                                        const raw = (RESOURCE_TYPES as string[]).includes(it as ResourceType);
                                        const prod = producerOf(it);
                                        const needTech: TechId | null = prod ? buildingTech(prod) : null;
                                        const techLocked = needTech !== null && !techs.includes(needTech);
                                        const cfg = prod ? BUILDINGS[prod] : null;
                                        const recipe = prod ? RECIPES[prod] : undefined;
                                        const count = prod ? buildings.filter((b) => b.type === prod).length : 0;
                                        const lvlLocked = !!cfg?.unlockLevel && level < cfg.unlockLevel;
                                        return (
                                            <div key={it} className="tech-chain">
                                                <div className="tech-chain-head">
                                                    <span>{ITEMS[it].icon} {ITEMS[it].name}</span>
                                                    <span className="tech-chain-need">ещё {short}</span>
                                                </div>
                                                <div className="tech-chain-recipe">
                                                    {raw
                                                        ? '⛏️ Ломай узлы, ставь фермы/шахты или башни'
                                                        : cfg && recipe
                                                            ? cfg.icon + ' ' + cfg.name + (count > 0 ? ' ×' + count : ' — не построено') + ' · ' + recipeText(recipe)
                                                            : 'Покупается на рынке'}
                                                </div>
                                                {raw ? (
                                                    <button className="tech-chain-btn" onClick={goBreak}>⛏️ Режим разрушения</button>
                                                ) : techLocked && needTech ? (
                                                    <button className="tech-chain-btn warn" onClick={() => goTech(needTech)}>
                                                        🔬 Сначала «{TECH_BY_ID[needTech].name}»
                                                    </button>
                                                ) : prod && cfg && !lvlLocked ? (
                                                    <button className="tech-chain-btn" onClick={() => goBuild(prod)}>
                                                        {count > 0 ? '🏗️ Построить ещё' : '🏗️ Построить ' + cfg.name}
                                                    </button>
                                                ) : (
                                                    <button className="tech-chain-btn" onClick={goMarket}>📡 Купить на рынке</button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        )}

                        <button
                            className="tech-start"
                            disabled={!canStart}
                            style={canStart ? { background: 'linear-gradient(135deg, ' + meta.color + ', #ffffff33)' } : undefined}
                            onClick={() => { unlockAudio(); if (start(sel.id)) sfx.quest(); else sfx.error(); }}
                        >
                            {selStatus === 'done' ? '✓ Уже изучено'
                                : selStatus === 'active' ? '⏳ Идёт исследование…'
                                    : selStatus === 'locked' ? '🔒 Не открыто'
                                        : research ? 'Лаборатория занята'
                                            : missingMoney || missingItems.length > 0 ? 'Не хватает ресурсов'
                                                : 'Исследовать · ' + Math.round(selMs / 1000) + 'с'}
                        </button>
                    </aside>
                </div>
            </div>
        </div>
    );
}