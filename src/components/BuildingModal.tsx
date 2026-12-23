import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import {
    BUILDINGS, RECIPES, ITEMS, BOOSTS, BOOST_TYPES, BUFFER_CAP, BOOST_SLOTS, ALL_ITEMS,
    RENEWABLE_GENERATORS, FUEL_GENERATORS, SCIENCE, AURA, TOWERS,
} from '../game/config';
import { recipeText, speedOf, energyCost, yieldBonus } from '../game/economy';
import { isBuilt } from '../game/buildings';
import { isStorage, slotsOf, storedSum, storedCap, storedTotal } from '../game/storage';
import { computeBonuses, buildingRole, roleSummary, familySpeed } from '../game/bonuses';
import { countItem } from '../state/inventory';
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
                    <div
                        key={i}
                        className={'cell' + (it ? ' filled' : '')}
                        title={it ? ITEMS[it].name + ' · ' + (buf[it] ?? 0) + '/' + BUFFER_CAP : 'пусто'}
                    >
                        {it ? (
                            <>
                                <span className="cell-icon">{ITEMS[it].icon}</span>
                                <span className="cell-n">{buf[it]}</span>
                            </>
                        ) : (
                            <span className="cell-empty">·</span>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

function StatRow({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return (
        <div className="tech-cost-row">
            <span>{label}</span>
            <b style={tone ? { color: tone } : undefined}>{value}</b>
        </div>
    );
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
    const ecost = r ? energyCost(b, r, bon.energyCostMul) : 0;
    const nodesInRange = tower
        ? nodes.filter((n) => {
            const cx = b.x + (cfg.w - 1) / 2;
            const cy = b.y + (cfg.h - 1) / 2;
            return Math.max(Math.abs(n.x - cx), Math.abs(n.y - cy)) <= tower.range;
        }).length
        : 0;
    const ammoHave = tower ? countItem('ammo') : 0;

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

                {!isBuilt(b) && (
                    <div className="inside-foot" style={{ color: '#f6ad55' }}>
                        🏗️ Строится · осталось {Math.max(0, Math.ceil((b.startedAt + b.buildMs - now) / 1000))}с
                    </div>
                )}

                {gen && (
                    <>
                        <div className="tech-block-title">Энергосистема</div>
                        <div className="tech-costs">
                            <StatRow label="Ёмкость батареи" value={'⚡ +' + gen.cap} tone="#ffd700" />
                            <StatRow label="Вклад в реген" value={'+' + Math.round(gen.rate * 100) + '%'} tone="#7ef0b2" />
                            <StatRow label="Всего энергии сейчас" value={energy + ' / ' + bon.energyCap} />
                        </div>
                        <div className="bar small">
                            <div className="bar-fill energy" style={{ width: (bon.energyCap > 0 ? energy / bon.energyCap : 0) * 100 + '%' }} />
                        </div>
                        {(() => {
                            const f = FUEL_GENERATORS[b.type];
                            if (!f) {
                                return <div className="inside-foot">♻️ Возобновляемый источник — работает всегда, топливо не требуется.</div>;
                            }
                            const next = b.nextFuelConsumeAt ?? 0;
                            const left = Math.max(0, Math.ceil((next - now) / 1000));
                            const stored = storedTotal(buildings);
                            const available = (inventory[f.fuel] ?? 0) + (stored[f.fuel] ?? 0);
                            const hasFuel = available >= f.amount;
                            return (
                                <>
                                    <div className="tech-costs" style={{ marginTop: 8 }}>
                                        <StatRow
                                            label="Расход топлива"
                                            value={f.amount + ' ' + ITEMS[f.fuel].icon + ' / ' + (f.intervalMs / 1000) + 'с'}
                                            tone={hasFuel ? '#7ef0b2' : '#ff8a8a'}
                                        />
                                        <StatRow
                                            label="Доступно топлива"
                                            value={available + ' ' + ITEMS[f.fuel].icon}
                                            tone={hasFuel ? '#7ef0b2' : '#ff8a8a'}
                                        />
                                    </div>
                                    <div className="inside-foot" style={{ marginTop: 8, color: hasFuel ? undefined : '#ff8a8a' }}>
                                        ⚠️ Требует {ITEMS[f.fuel].icon} {ITEMS[f.fuel].name}. Без топлива генератор отключается.
                                        {hasFuel ? ' Следующий расход через ' + left + 'с.' : ' ⛔ НЕДОСТАТОЧНО ТОПЛИВА!'}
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
                            <StatRow label="Это здание ускоряет науку" value={'+' + Math.round(sci * 100) + '%'} tone="#b794f4" />
                            <StatRow label="Общая скорость исследований" value={'×' + bon.research.toFixed(2)} tone="#7ef0b2" />
                        </div>
                        <div className="inside-foot">Открой 🔬 дерево исследований (клавиша C) — время изучения уже пересчитано.</div>
                    </>
                )}

                {aura && (
                    <>
                        <div className="tech-block-title">Аура острова · действует глобально</div>
                        <div className="tech-costs">
                            {aura.prod ? <StatRow label="Скорость цехов" value={'+' + Math.round(aura.prod * 100) + '%'} tone="#f6ad55" /> : null}
                            {aura.belt ? <StatRow label="Скорость лент" value={'+' + Math.round(aura.belt * 100) + '%'} tone="#4fd1c5" /> : null}
                            {aura.robot ? <StatRow label="Скорость роботов" value={'+' + Math.round(aura.robot * 100) + '%'} tone="#63b3ed" /> : null}
                            {aura.sell ? <StatRow label="Выручка на рынке" value={'+' + Math.round(aura.sell * 100) + '%'} tone="#ffd700" /> : null}
                            {aura.regen ? <StatRow label="Регенерация энергии" value={'+' + Math.round(aura.regen * 100) + '%'} tone="#7ef0b2" /> : null}
                            {aura.robotMax ? <StatRow label="Лимит роботов" value={'+' + aura.robotMax} tone="#63b3ed" /> : null}
                            {aura.income ? <StatRow label="Пассивный доход" value={'+' + aura.income + ' 💰/мин'} tone="#ffd700" /> : null}
                        </div>
                        <div className="inside-foot">Каждое такое здание усиливает весь остров. Эффекты складываются.</div>
                    </>
                )}

                {tower && (
                    <>
                        <div className="tech-block-title">Автодобыча и боезапас</div>
                        <div className="tech-costs">
                            <StatRow label="Радиус обстрела" value={tower.range + ' клеток'} tone="#9fd8ff" />
                            <StatRow label="Интервал выстрела" value={(tower.ms / Math.max(0.2, bon.towerSpeed) / 1000).toFixed(2) + ' с'} tone="#7ef0b2" />
                            <StatRow label="Урон за выстрел" value={String(tower.dmg)} tone="#ff8a8a" />
                            <StatRow label="Узлов в радиусе" value={String(nodesInRange)} tone={nodesInRange > 0 ? '#7ef0b2' : '#5a6b82'} />
                            <StatRow
                                label="Патроны в наличии"
                                value={ammoHave + ' 🎯'}
                                tone={ammoHave >= tower.ammo ? '#7ef0b2' : '#ff8a8a'}
                            />
                            <StatRow label="Расход" value={tower.ammo + ' 🎯 за выстрел'} />
                            <StatRow
                                label="Хватит на выстрелов"
                                value={String(Math.floor(ammoHave / Math.max(1, tower.ammo)))}
                                tone={ammoHave > 0 ? '#9fd8ff' : '#ff8a8a'}
                            />
                        </div>
                        <div className="inside-foot" style={{ color: ammoHave >= tower.ammo ? undefined : '#ff8a8a' }}>
                            {ammoHave >= tower.ammo
                                ? '🗼 Башня сама бьёт ближайшие узлы и рассыпает ресурс — носильщики подберут.'
                                : '⛔ НЕТ ПАТРОНОВ. Построй 🎯 Арсенал: 1 🏗️ сталь + 1 ⚫ уголь → 8 🎯. Доставь их в рюкзак или на склад.'}
                        </div>
                    </>
                )}

                {b.type === 'wall' && (
                    <div className="inside-foot">Стена — дешёвая преграда. Персонаж и роботы обходят её, строй лабиринты и ограждай склады.</div>
                )}

                {storage && (
                    <>
                        <div className="inside-status">
                            <span>📦 Заполнение {storedSum(b)} / {storedCap(b, bon.slotCap)}</span>
                            <span className="inside-mods">ячейка × {bon.slotCap}</span>
                        </div>
                        <div className="bar"><div className="bar-fill store" style={{ width: (storedSum(b) / Math.max(1, storedCap(b, bon.slotCap))) * 100 + '%' }} /></div>
                        <div className="slot-grid" style={{ gridTemplateColumns: 'repeat(' + Math.min(3, Math.max(1, slots.length)) + ', 1fr)' }}>
                            {slots.map((sl, i) => (
                                <div key={i} className={'slot-card' + (sl.n > 0 ? ' filled' : '')}>
                                    <div className="slot-head">
                                        <span className="slot-idx">#{i + 1}</span>
                                        <span className="slot-count">{sl.n}/{bon.slotCap}</span>
                                    </div>
                                    <div className="slot-body">
                                        <span className="slot-icon">{sl.item ? ITEMS[sl.item].icon : '▫'}</span>
                                        <span className="slot-name">{sl.item ? ITEMS[sl.item].name : 'пусто'}</span>
                                    </div>
                                    <div className="bar tiny"><div className="bar-fill store" style={{ width: (sl.n / bon.slotCap) * 100 + '%' }} /></div>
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
                                        <button className="trade-btn" disabled={sl.n <= 0}
                                            onClick={() => { unlockAudio(); if (slotToStock(b.id, i) > 0) sfx.coin(); else sfx.error(); }}>⬇ Забрать</button>
                                        <button className="trade-btn"
                                            onClick={() => { unlockAudio(); if (stockToSlot(b.id, i) > 0) sfx.deposit(); else sfx.error(); }}>⬆ Внести</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="inside-foot">Лента, направленная В склад, кладёт груз · лента ОТ склада забирает его · генераторы и башни берут отсюда топливо и патроны</div>
                    </>
                )}

                {r && (
                    <>
                        <div className="inside-status">
                            <span>{running ? '⚙️ Производство идёт' : outTotal > 0 ? '📤 Продукция ждёт вывоза' : '⏸ Ожидание сырья'}</span>
                            <span className="inside-mods">
                                {speedOf(b) > 1 ? '⚡×1.5 ' : ''}{yieldBonus(b) > 0 ? '💎+' + yieldBonus(b) + ' ' : ''}
                                цикл {(effMs / 1000).toFixed(1)}с · 🔋{ecost}
                                {ecost > 0 && energy < ecost ? ' (мало!)' : ''}
                            </span>
                        </div>
                        <div className="bar"><div className="bar-fill energy" style={{ width: progress * 100 + '%' }} /></div>

                        <div className="inside-cols">
                            <Cells title={Object.keys(r.in).length === 0 ? 'Добыча из земли' : 'Приёмные ячейки · ' + inTotal} buf={b.input} tone="in" />
                            <Cells title={'Выходные ячейки · ' + outTotal} buf={b.output} tone="out" />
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
                            {Object.keys(r.in).length === 0
                                ? 'Добывающее здание: работает без сырья, только энергия. Ставь ленту спиной к зданию — она заберёт продукцию.'
                                : 'Лента, направленная В здание, кладёт сырьё · лента ОТ здания забирает продукцию · Esc — выйти'}
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}