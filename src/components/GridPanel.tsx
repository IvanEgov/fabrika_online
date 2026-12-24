import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '../state/store';
import { useUIStore } from '../state/uiStore';
import {
    BUILDINGS, RECIPES, RENEWABLE_GENERATORS, FUEL_GENERATORS, STORAGE, ITEMS,
    BASE_SUPPLY_W, STANDBY_FACTOR, upkeepOf,
} from '../game/config';
import { computeBonuses } from '../game/bonuses';
import { resolveGrid, drawOf, fmtW, batteryCap } from '../game/power';
import { isBuilt } from '../game/buildings';
import { buildingTech, TECH_BY_ID } from '../game/techs';
import { storedTotal } from '../game/storage';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType } from '../game/types';
import './GridPanel.css';

type View = 'grid' | 'budget';

function minsToEmpty(charge: number, deficit: number): string {
    if (deficit <= 0) return '—';
    const mins = (charge / deficit) * 60;
    if (mins < 1) return '<1 мин';
    if (mins < 60) return Math.round(mins) + ' мин';
    return (mins / 60).toFixed(1) + ' ч';
}

function minsToFull(charge: number, cap: number, surplus: number): string {
    if (surplus <= 0) return '—';
    const mins = ((cap - charge) / surplus) * 60;
    if (mins < 1) return 'полна';
    if (mins < 60) return Math.round(mins) + ' мин';
    return (mins / 60).toFixed(1) + ' ч';
}

export function GridPanel() {
    const open = useUIStore((s) => s.gridOpen);
    const setOpen = useUIStore((s) => s.setGridOpen);
    const [view, setView] = useState<View>('grid');
    const [now, setNow] = useState(Date.now());

    const buildings = useGameStore((s) => s.buildings);
    const inventory = useGameStore((s) => s.inventory);
    const energy = useGameStore((s) => s.energy);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const money = useGameStore((s) => s.money);
    const stats = useGameStore((s) => s.stats);
    const setTool = useGameStore((s) => s.setTool);

    useEffect(() => {
        if (!open) return;
        const id = setInterval(() => setNow(Date.now()), 500);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => { clearInterval(id); window.removeEventListener('keydown', onKey); };
    }, [open, setOpen]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'v' || e.key === 'V' || e.key === 'м' || e.key === 'М') {
                const s = useUIStore.getState();
                unlockAudio();
                s.setGridOpen(!s.gridOpen);
                sfx.open();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const bon = useMemo(() => computeBonuses(buildings, techs, skills, now), [buildings, techs, skills, now]);
    const mods = { supplyMul: bon.supplyMul, drawMul: bon.drawMul, batteryBonus: bon.batteryBonus };
    const stored = useMemo(() => storedTotal(buildings), [buildings]);
    const cap = batteryCap(buildings, mods);

    const wants = useMemo(
        () => new Set(buildings.filter((b) => isBuilt(b) && drawOf(b.type, b.boosts) > 0).map((b) => b.id)),
        [buildings],
    );
    const grid = resolveGrid(buildings, mods, energy, 1, now, wants);
    const balance = grid.supply - grid.demand;
    const deficit = Math.max(0, -balance);

    const generators = buildings.filter((b) => RENEWABLE_GENERATORS[b.type] || FUEL_GENERATORS[b.type]);
    const consumers = buildings
        .filter((b) => drawOf(b.type, b.boosts) > 0)
        .map((b) => ({ b, draw: Math.round(drawOf(b.type, b.boosts) * bon.drawMul) }))
        .sort((a, z) => z.draw - a.draw);

    const upkeepRows = buildings
        .filter((b) => isBuilt(b))
        .map((b) => ({ b, cost: upkeepOf(b.type) }))
        .sort((a, z) => z.cost - a.cost);
    const upkeepTotal = upkeepRows.reduce((a, r) => a + r.cost, 0);
    const net = bon.income - upkeepTotal;

    const options = useMemo(() => {
        const list: { type: BuildingType; watts: number; price: number; perWatt: number; need: number; fuel: string }[] = [];
        for (const t of Object.keys(BUILDINGS) as BuildingType[]) {
            const r = RENEWABLE_GENERATORS[t];
            const f = FUEL_GENERATORS[t];
            if (!r && !f) continue;
            const gate = buildingTech(t);
            if (gate && !techs.includes(gate)) continue;
            const raw = r ? r.watts : f!.watts;
            const watts = Math.round(raw * bon.supplyMul);
            if (watts <= 0) continue;
            const price = Math.round(BUILDINGS[t].price * (1 - bon.buildDiscount));
            list.push({
                type: t,
                watts,
                price,
                perWatt: price / watts,
                need: deficit > 0 ? Math.ceil(deficit / watts) : 1,
                fuel: f ? f.amount + ' ' + ITEMS[f.fuel].icon + '/' + (f.intervalMs / 1000) + 'с' : 'без топлива',
            });
        }
        return list.sort((a, z) => a.perWatt - z.perWatt).slice(0, 4);
    }, [techs, bon.supplyMul, bon.buildDiscount, deficit]);

    const noCore = consumers.filter((c) => !c.b.boosts.includes('boost_eff'));

    if (!open) {
        return (
            <button className={'grid-fab' + (deficit > 0 ? ' bad' : '')}
                title="Энергосеть и бюджет · V"
                onClick={() => { unlockAudio(); setOpen(true); sfx.open(); }}>
                <span className="grid-fab-dot" />
                {deficit > 0 ? '🔌 −' + fmtW(deficit) : '⚡ ' + fmtW(grid.supply)}
            </button>
        );
    }

    return (
        <div className="modal-scrim grid-scrim" onClick={() => setOpen(false)}>
            <div className="grid-modal" onClick={(e) => e.stopPropagation()}>
                <div className="grid-head">
                    <div>
                        <div className="grid-title">⚡ ЭНЕРГОСЕТЬ И БЮДЖЕТ</div>
                        <div className="grid-sub">
                            Полная нагрузка острова: сколько ватт вырабатывается, кто их ест, кто отключится первым
                            и сколько монет уходит на содержание. Клавиша V.
                        </div>
                    </div>
                    <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                </div>

                <div className="grid-tiles">
                    <div className={'grid-tile' + (deficit > 0 ? ' bad' : ' good')}>
                        <b>{deficit > 0 ? '−' + fmtW(deficit) : '+' + fmtW(balance)}</b>
                        <span>{deficit > 0 ? 'Дефицит' : 'Профицит'}</span>
                    </div>
                    <div className="grid-tile">
                        <b>{fmtW(grid.supply)}</b>
                        <span>Выработка</span>
                    </div>
                    <div className="grid-tile">
                        <b>{fmtW(grid.demand)}</b>
                        <span>Потребление</span>
                    </div>
                    <div className={'grid-tile' + (net < 0 ? ' bad' : ' good')}>
                        <b>{net >= 0 ? '+' : ''}{net} 💰</b>
                        <span>Чистый поток / мин</span>
                    </div>
                </div>

                <div className="grid-batt">
                    <div className="grid-batt-row">
                        <span>🔋 Батарея</span>
                        <b>{energy.toFixed(1)} / {cap} Вт·ч</b>
                        <span className="grid-batt-time">
                            {deficit > 0
                                ? 'сядет через ' + minsToEmpty(energy, deficit)
                                : 'полна через ' + minsToFull(energy, cap, balance)}
                        </span>
                    </div>
                    <div className="grid-batt-bar">
                        <i style={{ width: (cap > 0 ? Math.min(100, (energy / cap) * 100) : 0) + '%' }} />
                    </div>
                    {deficit > 0 && (
                        <div className="grid-warn">
                            Дефицит {fmtW(deficit)} разряжает батарею. Когда она сядет, дорогие потребители отключатся:
                            сначала наука и оборона, добыча и цеха держатся до последнего.
                        </div>
                    )}
                </div>

                <div className="grid-tabs">
                    <button className={'grid-tab' + (view === 'grid' ? ' on' : '')}
                        onClick={() => { unlockAudio(); setView('grid'); sfx.rotate(); }}>
                        🔌 Сеть · {generators.length} генераторов / {consumers.length} потребителей
                    </button>
                    <button className={'grid-tab' + (view === 'budget' ? ' on' : '')}
                        onClick={() => { unlockAudio(); setView('budget'); sfx.rotate(); }}>
                        💰 Бюджет · {upkeepTotal} 💰/мин
                    </button>
                </div>

                <div className="grid-body">
                    {view === 'grid' && (
                        <>
                            <div className="grid-section">Выработка</div>
                            <div className="grid-row base">
                                <span className="grid-ico">🏝️</span>
                                <div className="grid-name">Базовая сеть острова</div>
                                <div className="grid-val good">+{fmtW(Math.round(BASE_SUPPLY_W * bon.supplyMul))}</div>
                                <div className="grid-note">всегда</div>
                            </div>
                            {generators.length === 0 && <div className="grid-empty">Генераторов нет — вся мощность только от базовой сети.</div>}
                            {generators.map((b) => {
                                const cfg = BUILDINGS[b.type];
                                const r = RENEWABLE_GENERATORS[b.type];
                                const f = FUEL_GENERATORS[b.type];
                                const built = isBuilt(b);
                                const raw = r ? r.watts : f!.watts;
                                const watts = Math.round(raw * bon.supplyMul);
                                const fuelHave = f ? (inventory[f.fuel] ?? 0) + (stored[f.fuel] ?? 0) : 0;
                                const dry = !!f && fuelHave < f.amount;
                                const left = f ? Math.max(0, Math.ceil(((b.nextFuelConsumeAt ?? 0) - now) / 1000)) : 0;
                                return (
                                    <div key={b.id} className={'grid-row' + (!built ? ' pending' : dry ? ' bad' : '')}>
                                        <span className="grid-ico">{cfg.icon}</span>
                                        <div className="grid-name">
                                            {cfg.name}
                                            <em>
                                                {!built ? 'строится · ' + Math.max(0, Math.ceil((b.startedAt + b.buildMs - now) / 1000)) + 'с'
                                                    : f ? ITEMS[f.fuel].icon + ' ' + fuelHave + ' в запасе · расход через ' + left + 'с'
                                                        : 'возобновляемый'}
                                            </em>
                                        </div>
                                        <div className={'grid-val' + (built && !dry ? ' good' : ' off')}>
                                            {built && !dry ? '+' + fmtW(watts) : 'отключён'}
                                        </div>
                                        <div className="grid-note">{f ? (dry ? 'НЕТ ТОПЛИВА' : 'топливный') : 'без топлива'}</div>
                                    </div>
                                );
                            })}

                            <div className="grid-section">Потребители · по убыванию аппетита</div>
                            {consumers.length === 0 && <div className="grid-empty">Пока никто не потребляет мощность.</div>}
                            {consumers.map(({ b, draw }) => {
                                const cfg = BUILDINGS[b.type];
                                const built = isBuilt(b);
                                const powered = grid.powered.has(b.id);
                                const active = wants.has(b.id);
                                const shown = active ? draw : Math.round(draw * STANDBY_FACTOR);
                                const core = b.boosts.includes('boost_eff');
                                const r = RECIPES[b.type];
                                return (
                                    <div key={b.id} className={'grid-row' + (!built ? ' pending' : !powered ? ' bad' : '')}>
                                        <span className="grid-ico">{cfg.icon}</span>
                                        <div className="grid-name">
                                            {cfg.name}
                                            <em>
                                                {!built ? 'строится'
                                                    : !powered ? 'ОТКЛЮЧЁН — не хватает мощности'
                                                        : active ? (r ? 'работает' : 'дежурный режим') : 'простой · ' + Math.round(STANDBY_FACTOR * 100) + '% нагрузки'}
                                                {core ? ' · 🔌 эконом-ядро −40%' : ''}
                                            </em>
                                        </div>
                                        <div className={'grid-val' + (powered ? ' eat' : ' off')}>−{fmtW(shown)}</div>
                                        <div className="grid-note">{r ? 'цех' : STORAGE[b.type] ? 'склад' : 'прочее'}</div>
                                    </div>
                                );
                            })}

                            {deficit > 0 && (
                                <>
                                    <div className="grid-section">Чем закрыть дефицит {fmtW(deficit)}</div>
                                    {options.map((o) => (
                                        <div key={o.type} className="grid-row fix">
                                            <span className="grid-ico">{BUILDINGS[o.type].icon}</span>
                                            <div className="grid-name">
                                                {BUILDINGS[o.type].name} ×{o.need}
                                                <em>{fmtW(o.watts)} каждый · {o.fuel} · {o.perWatt.toFixed(2)} 💰 за ватт</em>
                                            </div>
                                            <div className="grid-val">{(o.price * o.need).toLocaleString('ru-RU')} 💰</div>
                                            <button className="grid-build"
                                                onClick={() => { unlockAudio(); setTool({ kind: 'build', type: o.type }); setOpen(false); sfx.place(); }}>
                                                Строить
                                            </button>
                                        </div>
                                    ))}
                                    {noCore.length > 0 && (
                                        <div className="grid-tip">
                                            🔌 Эконом-ядро снижает потребление здания на 40%. Без него сейчас {noCore.length} потребителей —
                                            это самый дешёвый способ снять дефицит без новых генераторов.
                                        </div>
                                    )}
                                </>
                            )}
                        </>
                    )}

                    {view === 'budget' && (
                        <>
                            <div className="grid-section">Доход и расход в минуту</div>
                            <div className="grid-row base">
                                <span className="grid-ico">🏦</span>
                                <div className="grid-name">Пассивный доход<em>банки, лавки, навык Инвестиции</em></div>
                                <div className="grid-val good">+{bon.income} 💰</div>
                                <div className="grid-note">в минуту</div>
                            </div>
                            <div className="grid-row bad">
                                <span className="grid-ico">🔧</span>
                                <div className="grid-name">Содержание построек<em>2% стоимости каждого здания в минуту</em></div>
                                <div className="grid-val off">−{upkeepTotal} 💰</div>
                                <div className="grid-note">{upkeepRows.length} зданий</div>
                            </div>
                            <div className={'grid-row' + (net < 0 ? ' bad' : ' good')}>
                                <span className="grid-ico">📊</span>
                                <div className="grid-name">Итог<em>без учёта продаж на рынке</em></div>
                                <div className={'grid-val' + (net < 0 ? ' off' : ' good')}>{net >= 0 ? '+' : ''}{net} 💰</div>
                                <div className="grid-note">в минуту</div>
                            </div>
                            <div className="grid-row base">
                                <span className="grid-ico">💰</span>
                                <div className="grid-name">Казна<em>заработано {stats.earned.toLocaleString('ru-RU')} · содержание выплачено {(stats.spentUpkeep ?? 0).toLocaleString('ru-RU')}</em></div>
                                <div className="grid-val">{Math.floor(money).toLocaleString('ru-RU')} 💰</div>
                                <div className="grid-note">{net < 0 ? 'хватит на ' + Math.max(0, Math.floor(money / Math.max(1, -net))) + ' мин' : 'растёт'}</div>
                            </div>

                            {net < 0 && (
                                <div className="grid-tip">
                                    Расход превышает пассивный доход на {-net} 💰/мин. Разница покрывается продажами:
                                    держи экспорт продукции по ленте в 📡 или сократи число дорогих зданий.
                                </div>
                            )}

                            <div className="grid-section">Содержание по зданиям · дорогие сверху</div>
                            {upkeepRows.map(({ b, cost }) => (
                                <div key={b.id} className="grid-row">
                                    <span className="grid-ico">{BUILDINGS[b.type].icon}</span>
                                    <div className="grid-name">
                                        {BUILDINGS[b.type].name}
                                        <em>стоимость {BUILDINGS[b.type].price.toLocaleString('ru-RU')} 💰</em>
                                    </div>
                                    <div className="grid-val off">−{cost} 💰</div>
                                    <div className="grid-note">в минуту</div>
                                </div>
                            ))}
                            {upkeepRows.length === 0 && <div className="grid-empty">Построек пока нет — содержание нулевое.</div>}
                        </>
                    )}
                </div>

                <div className="grid-foot">
                    Множитель выработки ×{bon.supplyMul.toFixed(2)} · множитель расхода ×{bon.drawMul.toFixed(2)} ·
                    батарея {cap} Вт·ч · ESC или клик вне окна — закрыть
                </div>
            </div>
        </div>
    );
}