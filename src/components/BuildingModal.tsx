import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import { BUILDINGS, RECIPES, ITEMS, BOOSTS, BOOST_TYPES, BUFFER_CAP, BOOST_SLOTS } from '../game/config';
import { recipeText, speedOf, energyCost, yieldBonus } from '../game/economy';
import { unlockAudio, sfx } from '../game/sound';
import type { BoostType, ItemType } from '../game/types';

function Cells({ title, buf, tone }: { title: string; buf: Partial<Record<ItemType, number>>; tone: string }) {
    const entries = (Object.keys(buf) as ItemType[]).filter((k) => (buf[k] ?? 0) > 0);
    const slots = Array.from({ length: 6 }, (_, i) => entries[i] ?? null);
    return (
        <div className="cell-block">
            <div className={'cell-title ' + tone}>{title}</div>
            <div className="cell-grid">
                {slots.map((it, i) => (
                    <div key={i} className={'cell' + (it ? ' filled' : '')} title={it ? ITEMS[it].name + ' · ' + (buf[it] ?? 0) + '/' + BUFFER_CAP : 'пусто'}>
                        {it ? <><span className="cell-icon">{ITEMS[it].icon}</span><span className="cell-n">{buf[it]}</span></> : <span className="cell-empty">·</span>}
                    </div>
                ))}
            </div>
        </div>
    );
}

export function BuildingModal() {
    const id = useGameStore((s) => s.insideId);
    const setInside = useGameStore((s) => s.setInside);
    const buildings = useGameStore((s) => s.buildings);
    const inventory = useGameStore((s) => s.inventory);
    const energy = useGameStore((s) => s.energy);
    const feed = useGameStore((s) => s.feedBuilding);
    const collect = useGameStore((s) => s.collectOutput);
    const setBoost = useGameStore((s) => s.setBoost);

    useEffect(() => {
        if (!id) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setInside(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [id, setInside]);

    const b = buildings.find((x) => x.id === id);
    if (!id || !b) return null;

    const cfg = BUILDINGS[b.type];
    const r = RECIPES[b.type];
    const running = b.cycleStartedAt !== null;
    const progress = running && r ? Math.min(1, (Date.now() - (b.cycleStartedAt ?? 0)) / (r.ms / speedOf(b))) : 0;

    return (
        <div className="modal-scrim" onClick={() => setInside(null)}>
            <div className="inside-modal" onClick={(e) => e.stopPropagation()}>
                <div className="inside-head">
                    <div>
                        <div className="inside-title">{cfg.icon} {cfg.name} · внутри</div>
                        <div className="inside-sub">{r ? recipeText(r) : 'Приёмник ресурсов и +5 к максимальной энергии'}</div>
                    </div>
                    <button className="ctl" onClick={() => setInside(null)}>✕</button>
                </div>

                {r && (
                    <div className="inside-status">
                        <span>{running ? '⚙️ Производство идёт' : '⏸ Ожидание сырья'}</span>
                        <span className="inside-mods">
                            {speedOf(b) > 1 ? '⚡×1.5 ' : ''}{yieldBonus(b) > 0 ? '💎+' + yieldBonus(b) + ' ' : ''}
                            🔋 {energyCost(b, r)} эн. {energy < energyCost(b, r) ? '(мало!)' : ''}
                        </span>
                    </div>
                )}
                {r && <div className="bar"><div className="bar-fill energy" style={{ width: progress * 100 + '%' }} /></div>}

                <div className="inside-cols">
                    <Cells title={r ? 'Приёмные ячейки' : 'Складские ячейки'} buf={b.input} tone="in" />
                    <Cells title="Выходные ячейки" buf={b.output} tone="out" />
                </div>

                <div className="inside-actions">
                    {r && (
                        <button className="trade-btn wide" onClick={() => { unlockAudio(); if (feed(b.id) > 0) sfx.deposit(); else sfx.error(); }}>
                            ⬆ Внести сырьё со склада
                        </button>
                    )}
                    <button className="trade-btn wide" onClick={() => { unlockAudio(); if (collect(b.id) > 0) sfx.coin(); else sfx.error(); }}>
                        ⬇ Забрать всё на склад
                    </button>
                </div>

                <div className="boost-title">Буст-ячейки ({BOOST_SLOTS})</div>
                <div className="boost-row">
                    {Array.from({ length: BOOST_SLOTS }, (_, i) => {
                        const cur = b.boosts[i] as BoostType | null;
                        return (
                            <div key={i} className={'boost-slot' + (cur ? ' filled' : '')}>
                                {cur ? (
                                    <>
                                        <div className="boost-cur">{ITEMS[cur].icon} {ITEMS[cur].name}</div>
                                        <div className="boost-desc">{BOOSTS[cur].desc}</div>
                                        <button className="trade-btn" onClick={() => { unlockAudio(); if (setBoost(b.id, i, null)) sfx.buy(); }}>Снять</button>
                                    </>
                                ) : (
                                    <>
                                        <div className="boost-cur dim">Пустая ячейка</div>
                                        <div className="boost-pick">
                                            {BOOST_TYPES.map((t) => (
                                                <button
                                                    key={t}
                                                    className="trade-btn"
                                                    disabled={inventory[t] <= 0}
                                                    title={BOOSTS[t].desc + ' · на складе: ' + inventory[t]}
                                                    onClick={() => { unlockAudio(); if (setBoost(b.id, i, t)) sfx.deposit(); else sfx.error(); }}
                                                >
                                                    {ITEMS[t].icon} {inventory[t]}
                                                </button>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        );
                    })}
                </div>
                <div className="inside-foot">Носильщики 📦 сами приносят сюда сырьё и уносят продукцию · Esc — выйти</div>
            </div>
        </div>
    );
}