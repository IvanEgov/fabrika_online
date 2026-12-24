import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import {
    BUILDINGS, RECIPES, ITEMS, BOOSTS, BOOST_TYPES, BUFFER_CAP, BOOST_SLOTS, ALL_ITEMS,
    RENEWABLE_GENERATORS, FUEL_GENERATORS, SCIENCE, AURA, TOWERS, STORAGE, upkeepOf,
} from '../game/config';
import { recipeText, speedOf, yieldBonus, powerOf } from '../game/economy';
import { isBuilt } from '../game/buildings';
import { isStorage, slotsOf, storedSum, storedCap, storedTotal } from '../game/storage';
import { computeBonuses, buildingRole, roleSummary, familySpeed } from '../game/bonuses';
import { countItem } from '../state/inventory';
import { fmtW, drawOf } from '../game/power';
import { isProtected } from '../game/budget';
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
                    <div key={i} className={'cell' + (it ? ' filled' : '')}
                        title={it ? ITEMS[it].name + ' · ' + (buf[it] ?? 0) + '/' + BUFFER_CAP : 'пусто'}>
                        {it ? (<><span className="cell-icon">{ITEMS[it].icon}</span><span className="cell-n">{buf[it]}</span></>)
                            : <span className="cell-empty">·</span>}
                    </div>
                ))}
            </div>
        </div>
    );
}

function StatRow({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return <div className="tech-cost-row"><span>{label}</span><b style={tone ? { color: tone } : undefined}>{value}</b></div>;
}

export function BuildingModal() {
    const id = useGameStore((s) => s.insideId);
    const setInside = useGameStore((s) => s.setInside);
    const buildings = useGameStore((s) => s.buildings);
    const inventory = useGameStore((s) => s.inventory);
    const energy = useGameStore((s) => s.energy);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const nodes = useGameStore((s) => s.nodes);
    const stats = useGameStore((s) => s.stats);
    const feed = useGameStore((s) => s.feedBuilding);
    const collect = useGameStore((s) => s.collectOutput);
    const setBoost = useGameStore((s) => s.setBoost);
    const setSlotFilter = useGameStore((s) => s.setSlotFilter);
    const slotToStock = useGameStore((s) => s.slotToStock);
    const stockToSlot = useGameStore((s) => s.stockToSlot);
    const requestMarket = useGameStore((s) => s.requestMarket);
    const demolishAt = useGameStore((s) => s.demolishAt);

    useEffect(() => {
        if (!id) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setInside(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [id, setInside]);

    const b = buildings.find((x) => x.id === id);
    if (!id || !b) return null;

    const now = Date.now();
    const bon = computeBonuses(buildings, techs, skills, now);
    const cfg = BUILDINGS[b.type];
    const r = RECIPES[b.type];
    const storage = isStorage(b.type);
    const gen = RENEWABLE_GENERATORS[b.type] ?? FUEL_GENERATORS[b.type];
    const sci = SCIENCE[b.type];
    const aura = AURA[b.type];
    const tower = TOWERS[b.type];
    const slots = slotsOf(b);
    const running = b.cycleStartedAt !== null;
    const effMs = r ? r.ms / (speedOf(b) * bon.prod * familySpeed(b.type, skills)) : 0;
    const progress = running && r ? Math.min(1, (now - (b.cycleStartedAt ?? 0)) / effMs) : 0;
    const outTotal = (Object.keys(b.output) as ItemType[]).reduce((a, k) => a + (b.output[k] ?? 0), 0);
    const inTotal = (Object.keys(b.input) as ItemType[]).reduce((a, k) => a + (b.input[k] ?? 0), 0);
    const rawDraw = drawOf(b.type, b.boosts);
    const draw = powerOf(b, bon.drawMul);
    const ammoHave = tower ? countItem('ammo') : 0;
    const debt = stats.debt ?? 0;
    const nodesInRange = tower
        ? nodes.filter((n) => {
            const cx = b.x + (cfg.w - 1) / 2;
            const cy = b.y + (cfg.h - 1) / 2;
            return Math.max(Math.abs(n.x - cx), Math.abs(n.y - cy)) <= tower.range;
        }).length
        : 0;

    return (
        <div className="modal-scrim" onClick={() => setInside(null)}>
            <div className="inside-modal" onClick={(e) => e.stopPropagation()}>
                <div className="inside-head">
                    <div>
                        <div className="inside-title">{cfg.icon} {cfg.name}</div>
                        <div className="inside-sub">
                            <b style={{ color: '#9ff5ec' }}>{buildingRole(b.type)}</b>
                            {' · '}{roleSummary(b.type, bon.slotCap) || (r ? recipeText(r) : cfg.w + '×' + cfg.h)}
                        </div>
                    </div>
                    <button className="ctl" onClick={() => setInside(null)}>✕</button>
                </div>

                {b.mothballed && (
                    <div style={{
                        padding: '11px 12px', borderRadius: 10,
                        background: 'linear-gradient(150deg, rgba(155,44,44,0.4), rgba(16,25,42,0.9))',
                        border: '1px solid #ff8a8a',
                    }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#ffc9c9' }}>🔒 ЗАКОНСЕРВИРОВАНО</div>
                        <div style={{ fontSize: 11.5, color: '#ffd9b0', lineHeight: 1.5, marginTop: 5 }}>
                            Не хватает монет на содержание. Постройка остановлена: не производит, не потребляет
                            мощность и не берёт {upkeepOf(b.type)} 💰/мин. Долг острова — {Math.ceil(debt).toLocaleString('ru-RU')} 💰.
                        </div>
                        <div style={{ fontSize: 11, color: '#9fb0c6', lineHeight: 1.5, marginTop: 4 }}>
                            Продай продукцию или разбери лишние здания — как только долг начнёт таять, постройка оживёт сама.
                        </div>
                        <div style={{ display: 'flex', gap: 7, marginTop: 8 }}>
                            <button className="trade-btn wide"
                                onClick={() => { unlockAudio(); setInside(null); requestMarket(); }}>
                                📡 На рынок
                            </button>
                            <button className="trade-btn wide"
                                onClick={() => {
                                    unlockAudio();
                                    if (window.confirm('Снести ' + cfg.name + '? Вернётся половина стоимости и весь груз.')) {
                                        const res = demolishAt(b.x, b.y);
                                        if (res) sfx.remove(); else sfx.error();
                                        setInside(null);
                                    }
                                }}>
                                🗑 Снести · +{Math.round(cfg.price * (1 - bon.buildDiscount) * 0.5)} 💰
                            </button>
                        </div>
                    </div>
                )}

                <div className="tech-costs">
                    {!isBuilt(b) && <StatRow label="Строится" value={Math.max(0, Math.ceil((b.startedAt + b.buildMs - now) / 1000)) + ' с'} tone="#f6ad55" />}
                    {rawDraw > 0 && (
                        <StatRow
                            label="Потребление мощности"
                            value={b.mothballed ? '⚡ 0 Вт · стоит' : '⚡ ' + fmtW(draw) + (b.boosts.includes('boost_eff') ? ' (эконом-ядро)' : '')}
                            tone={b.mothballed ? '#5a6b82' : '#f6ad55'}
                        />
                    )}
                    <StatRow
                        label="Содержание"
                        value={b.mothballed ? '0 💰/мин · законсервировано' : upkeepOf(b.type) + ' 💰/мин'}
                        tone={b.mothballed ? '#5a6b82' : '#ff8a8a'}
                    />
                    {isProtected(b.type) && <StatRow label="Защита от консервации" value="не отключается за долг" tone="#7ef0b2" />}
                </div>

                {gen && (
                    <>
                        <div className="tech-block-title">Выработка мощности</div>
                        <div className="tech-costs">
                            <StatRow label="Отдаёт в сеть" value={'⚡ ' + fmtW(Math.round(gen.watts * bon.supplyMul))} tone="#7ef0b2" />
                            <StatRow label="Батарея острова" value={'🔋 ' + energy.toFixed(1) + ' Вт·ч'} tone="#63b3ed" />
                        </div>
                        {(() => {
                            const f = FUEL_GENERATORS[b.type];
                            if (!f) return <div className="inside-foot">♻️ Возобновляемый источник — работает всегда, топливо не нужно.</div>;
                            const next = b.nextFuelConsumeAt ?? 0;
                            const left = Math.max(0, Math.ceil((next - now) / 1000));
                            const stored = storedTotal(buildings);
                            const available = (inventory[f.fuel] ?? 0) + (stored[f.fuel] ?? 0);
                            const hasFuel = available >= f.amount;
                            return (
                                <>
                                    <div className="tech-costs" style={{ marginTop: 8 }}>
                                        <StatRow label="Расход топлива" value={f.amount + ' ' + ITEMS[f.fuel].icon + ' / ' + (f.intervalMs / 1000) + 'с'} tone={hasFuel ? '#7ef0b2' : '#ff8a8a'} />
                                        <StatRow label="Доступно топлива" value={available + ' ' + ITEMS[f.fuel].icon} tone={hasFuel ? '#7ef0b2' : '#ff8a8a'} />
                                    </div>
                                    <div className="inside-foot" style={{ color: hasFuel ? undefined : '#ff8a8a' }}>
                                        {hasFuel ? 'Следующий расход через ' + left + ' с.' : '⛔ НЕТ ТОПЛИВА — генератор не отдаёт мощность.'}
                                    </div>
                                </>
                            );
                        })()}
                    </>
                )}

                {sci && (
                    <>
                        <div className="tech-block-title">Научный вклад</div>
                        <div className="tech-costs">
                            <StatRow label="Ускоряет науку" value={b.mothballed ? 'стоит' : '+' + Math.round(sci * 100) + '%'} tone="#b794f4" />
                            <StatRow label="Общая скорость" value={'×' + bon.research.toFixed(2)} tone="#7ef0b2" />
                        </div>
                    </>
                )}

                {aura && (
                    <>
                        <div className="tech-block-title">Аура острова</div>
                        <div className="tech-costs">
                            {aura.prod ? <StatRow label="Цеха" value={'+' + Math.round(aura.prod * 100) + '%'} tone="#f6ad55" /> : null}
                            {aura.supply ? <StatRow label="Выработка" value={'+' + Math.round(aura.supply * 100) + '%'} tone="#7ef0b2" /> : null}
                            {aura.draw ? <StatRow label="Потребление" value={Math.round(aura.draw * 100) + '%'} tone="#63b3ed" /> : null}
                            {aura.sell ? <StatRow label="Выручка" value={'+' + Math.round(aura.sell * 100) + '%'} tone="#ffd700" /> : null}
                            {aura.income ? <StatRow label="Доход" value={'+' + aura.income + ' 💰/мин'} tone="#ffd700" /> : null}
                            {aura.robotMax ? <StatRow label="Лимит роботов" value={'+' + aura.robotMax} tone="#63b3ed" /> : null}
                        </div>
                    </>
                )}

                {tower && (
                    <>
                        <div className="tech-block-title">Автодобыча и боезапас</div>
                        <div className="tech-costs">
                            <StatRow label="Радиус" value={tower.range + ' клеток'} tone="#9fd8ff" />
                            <StatRow label="Интервал" value={(tower.ms / Math.max(0.2, bon.towerSpeed) / 1000).toFixed(2) + ' с'} tone="#7ef0b2" />
                            <StatRow label="Узлов в радиусе" value={String(nodesInRange)} tone={nodesInRange > 0 ? '#7ef0b2' : '#5a6b82'} />
                            <StatRow label="Патроны" value={ammoHave + ' 🎯'} tone={ammoHave >= tower.ammo ? '#7ef0b2' : '#ff8a8a'} />
                        </div>
                        <div className="inside-foot" style={{ color: ammoHave >= tower.ammo ? undefined : '#ff8a8a' }}>
                            {ammoHave >= tower.ammo ? '🗼 Башня бьёт узлы и рассыпает ресурс.' : '⛔ НЕТ ПАТРОНОВ. Арсенал: сталь + уголь → 8 🎯.'}
                        </div>
                    </>
                )}

                {b.type === 'wall' && <div className="inside-foot">Стена — дешёвая преграда. Персонаж и роботы обходят её.</div>}

                {storage && (
                    <>
                        <div className="inside-status">
                            <span>📦 {storedSum(b)} / {storedCap(b, bon.slotCap)}</span>
                            <span className="inside-mods">🔋 +{STORAGE[b.type]?.battery ?? 0} Вт·ч к батарее</span>
                        </div>
                        <div className="bar"><div className="bar-fill store" style={{ width: (storedSum(b) / Math.max(1, storedCap(b, bon.slotCap))) * 100 + '%' }} /></div>
                        <div className="slot-grid" style={{ gridTemplateColumns: 'repeat(' + Math.min(3, Math.max(1, slots.length)) + ', 1fr)' }}>
                            {slots.map((sl, i) => (
                                <div key={i} className={'slot-card' + (sl.n > 0 ? ' filled' : '')}>
                                    <div className="slot-head"><span className="slot-idx">#{i + 1}</span><span className="slot-count">{sl.n}/{bon.slotCap}</span></div>
                                    <div className="slot-body">
                                        <span className="slot-icon">{sl.item ? ITEMS[sl.item].icon : '▫'}</span>
                                        <span className="slot-name">{sl.item ? ITEMS[sl.item].name : 'пусто'}</span>
                                    </div>
                                    <div className="bar tiny"><div className="bar-fill store" style={{ width: (sl.n / bon.slotCap) * 100 + '%' }} /></div>
                                    <select className="slot-select" value={sl.filter ?? ''}
                                        onChange={(e) => {
                                            unlockAudio();
                                            const v = e.target.value;
                                            if (setSlotFilter(b.id, i, v === '' ? null : (v as ItemType))) sfx.rotate(); else sfx.error();
                                        }}>
                                        <option value="">Любой ресурс</option>
                                        {ALL_ITEMS.map((it) => <option key={it} value={it}>{ITEMS[it].icon} {ITEMS[it].name}</option>)}
                                    </select>
                                    <div className="slot-actions">
                                        <button className="trade-btn" disabled={sl.n <= 0}
                                            onClick={() => { unlockAudio(); if (slotToStock(b.id, i) > 0) sfx.coin(); else sfx.error(); }}>⬇ Забрать</button>
                                        <button className="trade-btn"
                                            onClick={() => { unlockAudio(); if (stockToSlot(b.id, i) > 0) sfx.deposit(); else sfx.error(); }}>⬆ Внести</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="inside-foot">Склад ещё и батарея. Склады не консервируются за долг — товар всегда можно забрать и продать.</div>
                    </>
                )}

                {r && (
                    <>
                        <div className="inside-status">
                            <span>
                                {b.mothballed ? '🔒 Законсервировано'
                                    : running ? '⚙️ Производство идёт'
                                        : outTotal > 0 ? '📤 Продукция ждёт вывоза'
                                            : '⏸ Ожидание сырья'}
                            </span>
                            <span className="inside-mods">
                                {speedOf(b) > 1 ? '⚡×1.5 ' : ''}{yieldBonus(b) > 0 ? '💎+' + yieldBonus(b) + ' ' : ''}
                                цикл {(effMs / 1000).toFixed(1)}с · ⚡{b.mothballed ? '0 Вт' : fmtW(draw)}
                            </span>
                        </div>
                        <div className="bar"><div className="bar-fill energy" style={{ width: progress * 100 + '%' }} /></div>

                        <div className="inside-cols">
                            <Cells title={Object.keys(r.in).length === 0 ? 'Добыча из земли' : 'Приём · ' + inTotal} buf={b.input} tone="in" />
                            <Cells title={'Выход · ' + outTotal} buf={b.output} tone="out" />
                        </div>

                        <div className="inside-actions">
                            {Object.keys(r.in).length > 0 && (
                                <button className="trade-btn wide" onClick={() => { unlockAudio(); if (feed(b.id) > 0) sfx.deposit(); else sfx.error(); }}>
                                    ⬆ Внести сырьё из рюкзака
                                </button>
                            )}
                            <button className="trade-btn wide" disabled={outTotal <= 0}
                                onClick={() => { unlockAudio(); if (collect(b.id) > 0) sfx.coin(); else sfx.error(); }}>
                                ⬇ Забрать продукцию ({outTotal})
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
                                                        <button key={t} className="trade-btn" disabled={(inventory[t] ?? 0) <= 0}
                                                            title={BOOSTS[t].desc + ' · в рюкзаке: ' + (inventory[t] ?? 0)}
                                                            onClick={() => { unlockAudio(); if (setBoost(b.id, i, t)) sfx.deposit(); else sfx.error(); }}>
                                                            {ITEMS[t].icon} {inventory[t] ?? 0}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        <div className="inside-foot">
                            Мощность берётся только пока идёт цикл · лента спиной к зданию забирает продукцию · Esc — выйти
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}