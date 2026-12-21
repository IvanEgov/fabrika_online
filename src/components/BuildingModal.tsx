import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import { BUILDINGS, RECIPES, ITEMS, BOOSTS, BOOST_TYPES, BUFFER_CAP, BOOST_SLOTS, SLOT_CAP, ALL_ITEMS } from '../game/config';
import { recipeText, speedOf, energyCost, yieldBonus } from '../game/economy';
import { isStorage, slotsOf, storedSum, storedCap, storageEnergy } from '../game/storage';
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
    const setSlotFilter = useGameStore((s) => s.setSlotFilter);
    const slotToStock = useGameStore((s) => s.slotToStock);
    const stockToSlot = useGameStore((s) => s.stockToSlot);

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
    const storage = isStorage(b.type);
    const slots = slotsOf(b);
    const running = b.cycleStartedAt !== null;
    const progress = running && r ? Math.min(1, (Date.now() - (b.cycleStartedAt ?? 0)) / (r.ms / speedOf(b))) : 0;

    return (
        <div className="modal-scrim" onClick={() => setInside(null)}>
            <div className="inside-modal" onClick={(e) => e.stopPropagation()}>
                <div className="inside-head">
                    <div>
                        <div className="inside-title">{cfg.icon} {cfg.name} · внутри</div>
                        <div className="inside-sub">
                            {storage
                                ? slots.length + ' ячеек · по ' + SLOT_CAP + ' шт · ⚡+' + storageEnergy(b.type) + ' энергии · всего ' + storedSum(b) + '/' + storedCap(b)
                                : r ? recipeText(r) : cfg.name}
                        </div>
                    </div>
                    <button className="ctl" onClick={() => setInside(null)}>✕</button>
                </div>

                {storage && (
                    <>
                        <div className="bar"><div className="bar-fill store" style={{ width: (storedSum(b) / Math.max(1, storedCap(b))) * 100 + '%' }} /></div>
                        <div className="slot-grid" style={{ gridTemplateColumns: 'repeat(' + Math.min(3, slots.length) + ', 1fr)' }}>
                            {slots.map((sl, i) => {
                                const pct = (sl.n / SLOT_CAP) * 100;
                                return (
                                    <div key={i} className={'slot-card' + (sl.n > 0 ? ' filled' : '')}>
                                        <div className="slot-head">
                                            <span className="slot-idx">#{i + 1}</span>
                                            <span className="slot-count">{sl.n}/{SLOT_CAP}</span>
                                        </div>
                                        <div className="slot-body">
                                            <span className="slot-icon">{sl.item ? ITEMS[sl.item].icon : '▫'}</span>
                                            <span className="slot-name">{sl.item ? ITEMS[sl.item].name : 'пусто'}</span>
                                        </div>
                                        <div className="bar tiny"><div className="bar-fill store" style={{ width: pct + '%' }} /></div>
                                        <select
                                            className="slot-select"
                                            value={sl.filter ?? ''}
                                            title="Какой ресурс хранить в этой ячейке"
                                            onChange={(e) => {
                                                unlockAudio();
                                                const v = e.target.value;
                                                if (setSlotFilter(b.id, i, v === '' ? null : (v as ItemType))) sfx.rotate(); else sfx.error();
                                            }}
                                        >
                                            <option value="">Любой ресурс</option>
                                            {ALL_ITEMS.map((it) => <option key={it} value={it}>{ITEMS[it].icon} {ITEMS[it].name}</option>)}
                                        </select>
                                        <div className="slot-actions">
                                            <button className="trade-btn" disabled={sl.n <= 0} title="Забрать в рюкзак/на рынок"
                                                onClick={() => { unlockAudio(); if (slotToStock(b.id, i) > 0) sfx.coin(); else sfx.error(); }}>⬇ Забрать</button>
                                            <button className="trade-btn" title="Наполнить из рюкзака"
                                                onClick={() => { unlockAudio(); if (stockToSlot(b.id, i) > 0) sfx.deposit(); else sfx.error(); }}>⬆ Внести</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="inside-foot">Лента 🔗 кладёт сюда груз · носильщики 📦 разносят отсюда по цехам · снос возвращает всё на рынок</div>
                    </>
                )}

                {!storage && (
                    <>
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
                            <Cells title="Приёмные ячейки" buf={b.input} tone="in" />
                            <Cells title="Выходные ячейки" buf={b.output} tone="out" />
                        </div>

                        <div className="inside-actions">
                            {r && (
                                <button className="trade-btn wide" onClick={() => { unlockAudio(); if (feed(b.id) > 0) sfx.deposit(); else sfx.error(); }}>
                                    ⬆ Внести сырьё из рюкзака
                                </button>
                            )}
                            <button className="trade-btn wide" onClick={() => { unlockAudio(); if (collect(b.id) > 0) sfx.coin(); else sfx.error(); }}>
                                ⬇ Забрать продукцию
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
                                                        <button key={t} className="trade-btn" disabled={inventory[t] <= 0}
                                                            title={BOOSTS[t].desc + ' · в рюкзаке: ' + inventory[t]}
                                                            onClick={() => { unlockAudio(); if (setBoost(b.id, i, t)) sfx.deposit(); else sfx.error(); }}>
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
                        <div className="inside-foot">Лента, направленная В здание, кладёт сырьё · лента ОТ здания забирает продукцию · Esc — выйти</div>
                    </>
                )}
            </div>
        </div>
    );
}