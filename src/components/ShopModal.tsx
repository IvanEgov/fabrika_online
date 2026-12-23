import { useState } from 'react';
import { SHOP_ITEMS, SHOP_CATEGORIES } from '../game/monetization';
import type { ShopItem } from '../game/monetization';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { useUIStore } from '../state/uiStore';
import { unlockAudio, sfx } from '../game/sound';

export function ShopModal() {
    const open = useUIStore((s) => s.shopOpen);
    const setOpen = useUIStore((s) => s.setShopOpen);
    const [category, setCategory] = useState<string>('boost');
    const money = useGameStore((s) => s.money);
    const user = useAuthStore((s) => s.user);
    const setAuthOpen = useAuthStore((s) => s.setModalOpen);

    const buy = (item: ShopItem) => {
        unlockAudio();
        if (!user) { setAuthOpen(true); sfx.error(); return; }
        window.alert('Покупка «' + item.name + '» за ' + item.priceRub + '₽ — подключение платежей в работе. Ваш капитал: ' + Math.floor(money) + ' 💰');
        sfx.quest();
    };

    if (!open) {
        return (
            <button className="shop-fab" onClick={() => { unlockAudio(); setOpen(true); sfx.open(); }} title="Магазин">
                🛒
            </button>
        );
    }

    return (
        <div className="modal-scrim" onClick={() => setOpen(false)}>
            <div className="shop-modal" onClick={(e) => e.stopPropagation()}>
                <div className="inside-head">
                    <div>
                        <div className="inside-title">🛒 Магазин</div>
                        <div className="inside-sub">Поддержите разработку и получите бонусы</div>
                    </div>
                    <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                </div>

                <div className="shop-categories">
                    {SHOP_CATEGORIES.map((c) => (
                        <button
                            key={c.id}
                            className={'shop-cat-btn' + (category === c.id ? ' active' : '')}
                            onClick={() => { unlockAudio(); setCategory(c.id); sfx.rotate(); }}
                        >
                            {c.icon} {c.name}
                        </button>
                    ))}
                </div>

                <div className="shop-grid">
                    {SHOP_ITEMS.filter((i) => i.category === category).map((item) => (
                        <div key={item.id} className="shop-card">
                            <div className="shop-card-icon">{item.icon}</div>
                            <div className="shop-card-body">
                                <div className="shop-card-name">{item.name}</div>
                                <div className="shop-card-desc">{item.desc}</div>
                            </div>
                            <div className="shop-card-price">
                                <span className="shop-price">{item.priceRub}₽</span>
                                <button className="shop-buy-btn" onClick={() => buy(item)}>Купить</button>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="shop-footer">Бусты временные, косметика — навсегда. Покупки поддерживают развитие игры.</div>
            </div>
        </div>
    );
}