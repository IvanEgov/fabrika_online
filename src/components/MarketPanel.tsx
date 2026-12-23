import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { ITEMS, TRADE_ITEMS, ENERGY_PACK } from '../game/config';
import { unitPrice, buyUnitPrice, maxEnergy, sellBonus } from '../game/economy';
import { storedTotal } from '../game/storage';
import { computeBonuses } from '../game/bonuses';
import { sfx, unlockAudio } from '../game/sound';
import type { ItemType } from '../game/types';

interface Pop { id: number; text: string }
let popId = 0;

function Trend({ mult, goodUp }: { mult: number; goodUp: boolean }) {
    if (mult > 1.03) return <span style={{ color: goodUp ? '#7ef0b2' : '#ff8a8a' }}>▲</span>;
    if (mult < 0.97) return <span style={{ color: goodUp ? '#ff8a8a' : '#7ef0b2' }}>▼</span>;
    return <span style={{ color: '#5a6b82' }}>·</span>;
}

export function MarketPanel() {
    const open = useGameStore((s) => s.marketOpen);
    const setOpen = useGameStore((s) => s.setMarketOpen);
    const money = useGameStore((s) => s.money);
    const inventory = useGameStore((s) => s.inventory);
    const buildings = useGameStore((s) => s.buildings);
    const market = useGameStore((s) => s.market);
    const level = useGameStore((s) => s.level);
    const skills = useGameStore((s) => s.skills);
    const techs = useGameStore((s) => s.techs);
    const energy = useGameStore((s) => s.energy);
    const sell = useGameStore((s) => s.sell);
    const buy = useGameStore((s) => s.buy);
    const buyEnergy = useGameStore((s) => s.buyEnergy);
    const [pops, setPops] = useState<Pop[]>([]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    if (!open) return null;

    const now = Date.now();
    const stored = storedTotal(buildings);
    const bon = computeBonuses(buildings, techs, skills, now);
    const cap = maxEnergy(buildings, now, bon.batteryBonus);
    const bonus = Math.round((sellBonus(level, skills.trade, bon.sell) - 1) * 100);

    const pop = (text: string) => {
        const id = ++popId;
        setPops((p) => [...p, { id, text }]);
        setTimeout(() => setPops((p) => p.filter((x) => x.id !== id)), 950);
    };

    const doSell = (it: ItemType, n: number) => {
        unlockAudio();
        const rev = sell(it, n);
        if (rev > 0) { sfx.coin(); pop('+' + rev + ' 💰'); } else sfx.error();
    };
    const doBuy = (it: ItemType, n: number) => {
        unlockAudio();
        if (buy(it, n)) { sfx.buy(); pop('−' + buyUnitPrice(market[it], it, bon.spread) * n + ' 💰'); } else sfx.error();
    };

    const haveBadge = (it: ItemType) => (
        <span className="market-have">
            <span className="market-have-bag" title="В рюкзаке — можно продать">🎒 {inventory[it] ?? 0}</span>
            {(stored[it] ?? 0) > 0 && <span className="market-have-stored" title="На складах">📦 {stored[it]}</span>}
        </span>
    );

    return (
        <div className="modal-scrim market-scrim" onClick={() => setOpen(false)}>
            <div className="market-modal" onClick={(e) => e.stopPropagation()}>
                <div className="market-head">
                    <div>
                        <div className="market-title">📡 МИРОВОЙ РЫНОК</div>
                        <div className="market-sub">Бонус +{bonus}% · продажа только из 🎒 · крупная партия обваливает цену</div>
                    </div>
                    <div className="market-money">
                        💰 {Math.floor(money).toLocaleString('ru-RU')}
                        {pops.map((p) => <span key={p.id} className="coin-pop">{p.text}</span>)}
                    </div>
                    <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                </div>

                <div className="market-energy">
                    <span>🔋 Батарея {energy.toFixed(1)}/{cap} Вт·ч — заряд +{ENERGY_PACK.amount}</span>
                    <button className="trade-btn" disabled={money < ENERGY_PACK.price || energy >= cap}
                        onClick={() => { unlockAudio(); if (buyEnergy()) { sfx.buy(); pop('+' + ENERGY_PACK.amount + ' 🔋'); } else sfx.error(); }}>
                        Зарядить · {ENERGY_PACK.price} 💰
                    </button>
                </div>

                <div className="market-cols">
                    <div className="market-col">
                        <div className="market-col-title sell">Продать</div>
                        <div className="market-list">
                            {TRADE_ITEMS.map((it) => {
                                const price = unitPrice(market[it] ?? 1, it);
                                const bag = inventory[it] ?? 0;
                                return (
                                    <div key={it} className="market-row">
                                        <div className="market-item">
                                            <span className="market-name">{ITEMS[it].icon} {ITEMS[it].name}</span>
                                            {haveBadge(it)}
                                        </div>
                                        <span className="market-price">{price} 💰 <Trend mult={market[it] ?? 1} goodUp /></span>
                                        <div className="market-actions">
                                            <button className="trade-btn" disabled={bag < 1} onClick={() => doSell(it, 1)}>1</button>
                                            <button className="trade-btn" disabled={bag < 1} onClick={() => doSell(it, Math.min(5, bag))}>5</button>
                                            <button className="trade-btn" disabled={bag < 1} onClick={() => doSell(it, bag)}>Всё</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="market-col">
                        <div className="market-col-title buy">Купить</div>
                        <div className="market-list">
                            {TRADE_ITEMS.map((it) => {
                                const price = buyUnitPrice(market[it] ?? 1, it, bon.spread);
                                return (
                                    <div key={it} className="market-row">
                                        <div className="market-item">
                                            <span className="market-name">{ITEMS[it].icon} {ITEMS[it].name}</span>
                                            {haveBadge(it)}
                                        </div>
                                        <span className="market-price">{price} 💰 <Trend mult={market[it] ?? 1} goodUp={false} /></span>
                                        <div className="market-actions">
                                            <button className="trade-btn" disabled={money < price} onClick={() => doBuy(it, 1)}>1</button>
                                            <button className="trade-btn" disabled={money < price * 5} onClick={() => doBuy(it, 5)}>5</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
                <div className="market-foot">Спред покупки ×{bon.spread.toFixed(2)} · ESC или клик вне окна — закрыть</div>
            </div>
        </div>
    );
}