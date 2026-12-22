import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { ITEMS, TRADE_ITEMS, ENERGY_PACK } from '../game/config';
import { unitPrice, buyUnitPrice, maxEnergy, sellBonus } from '../game/economy';
import { techEffects } from '../game/techs';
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
    const market = useGameStore((s) => s.market);
    const level = useGameStore((s) => s.level);
    const skills = useGameStore((s) => s.skills);
    const techs = useGameStore((s) => s.techs);
    const energy = useGameStore((s) => s.energy);
    const buildings = useGameStore((s) => s.buildings);
    const sell = useGameStore((s) => s.sell);
    const buy = useGameStore((s) => s.buy);
    const buyEnergy = useGameStore((s) => s.buyEnergy);
    const [pops, setPops] = useState<Pop[]>([]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpen(false);
                sfx.open();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    // ВАЖНО: если open === false, ничего не рендерим
    if (!open) return null;

    const eff = techEffects(techs);
    const maxE = maxEnergy(buildings, Date.now(), eff.maxEnergyBonus);
    const bonus = Math.round((sellBonus(level, skills.trade, eff.sellMul) - 1) * 100);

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
        if (buy(it, n)) { sfx.buy(); pop('−' + buyUnitPrice(market[it], it, eff.spread) * n + ' 💰'); } else sfx.error();
    };

    return (
        <div className="modal-scrim market-scrim" onClick={() => { setOpen(false); sfx.open(); }}>
            <div className="market-modal" onClick={(e) => e.stopPropagation()}>
                <div className="market-head">
                    <div>
                        <div className="market-title">📡 МИРОВОЙ РЫНОК</div>
                        <div className="market-sub">Бонус +{bonus}% · спред ×{eff.spread.toFixed(2)}</div>
                    </div>
                    <div className="market-money">
                        💰 {money.toLocaleString('ru-RU')}
                        {pops.map((p) => <span key={p.id} className="coin-pop">{p.text}</span>)}
                    </div>
                    <button
                        className="ctl"
                        onClick={() => { setOpen(false); sfx.open(); }}
                        style={{ fontSize: '16px', padding: '4px 10px' }}
                    >✕</button>
                </div>

                <div className="market-energy">
                    <span>⚡ Энергия {energy}/{maxE} — пакет +{ENERGY_PACK.amount}</span>
                    <button className="trade-btn" disabled={money < ENERGY_PACK.price || energy >= maxE}
                        onClick={() => { unlockAudio(); if (buyEnergy()) { sfx.buy(); pop('+' + ENERGY_PACK.amount + ' ⚡'); } else sfx.error(); }}>
                        Купить · {ENERGY_PACK.price} 💰
                    </button>
                </div>

                <div className="market-cols">
                    <div className="market-col">
                        <div className="market-col-title sell">Продать</div>
                        <div className="market-list">
                            {TRADE_ITEMS.map((it) => {
                                const price = unitPrice(market[it], it);
                                const stock = inventory[it] ?? 0;
                                return (
                                    <div key={it} className="market-row">
                                        <span className="market-item">{ITEMS[it].icon} {ITEMS[it].name}</span>
                                        <span className="market-price">{price} 💰 <Trend mult={market[it]} goodUp /></span>
                                        <span className="market-stock">×{stock}</span>
                                        <span className="market-actions">
                                            <button className="trade-btn" disabled={stock < 1} onClick={() => doSell(it, 1)}>1</button>
                                            <button className="trade-btn" disabled={stock < 1} onClick={() => doSell(it, Math.min(5, stock))}>5</button>
                                            <button className="trade-btn" disabled={stock < 1} onClick={() => doSell(it, stock)}>Всё</button>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <div className="market-col">
                        <div className="market-col-title buy">Купить</div>
                        <div className="market-list">
                            {TRADE_ITEMS.map((it) => {
                                const price = buyUnitPrice(market[it], it, eff.spread);
                                return (
                                    <div key={it} className="market-row">
                                        <span className="market-item">{ITEMS[it].icon} {ITEMS[it].name}</span>
                                        <span className="market-price">{price} 💰 <Trend mult={market[it]} goodUp={false} /></span>
                                        <span className="market-stock" />
                                        <span className="market-actions">
                                            <button className="trade-btn" disabled={money < price} onClick={() => doBuy(it, 1)}>1</button>
                                            <button className="trade-btn" disabled={money < price * 5} onClick={() => doBuy(it, 5)}>5</button>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
                <div className="market-foot">ESC или клик вне окна — закрыть</div>
            </div>
        </div>
    );
}