import { useState } from 'react';
import { SHOP_ITEMS, SHOP_CATEGORIES, type ShopItem } from '../game/monetization';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { unlockAudio, sfx } from '../game/sound';

export function ShopModal() {
    const [open, setOpen] = useState(false);
    const [category, setCategory] = useState('boost');
    const money = useGameStore((s) => s.money);
    const user = useAuthStore((s) => s.user);

    const handleBuy = (item: ShopItem) => {
        if (!user) {
            alert('Войдите в аккаунт для покупок');
            return;
        }
        // TODO: Интеграция с платежной системой (ЮKassa, Stripe, etc.)
        alert(`Покупка "${item.name}" за ${item.priceRub}₽ — интеграция платежей в разработке`);
        sfx.quest();
    };

    if (!open) {
        return (
            <button
                className="shop-fab"
                onClick={() => { unlockAudio(); setOpen(true); sfx.open(); }}
                title="Магазин"
            >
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
                    {SHOP_CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            className={'shop-cat-btn' + (category === cat.id ? ' active' : '')}
                            onClick={() => setCategory(cat.id)}
                        >
                            {cat.icon} {cat.name}
                        </button>
                    ))}
                </div>

                <div className="shop-grid">
                    {SHOP_ITEMS.filter((it) => it.category === category).map((item) => (
                        <div key={item.id} className="shop-card">
                            <div className="shop-card-icon">{item.icon}</div>
                            <div className="shop-card-body">
                                <div className="shop-card-name">{item.name}</div>
                                <div className="shop-card-desc">{item.desc}</div>
                            </div>
                            <div className="shop-card-price">
                                <span className="shop-price">{item.priceRub}₽</span>
                                <button className="shop-buy-btn" onClick={() => handleBuy(item)}>
                                    Купить
                                </button>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="shop-footer">
                    💡 Покупки поддерживают развитие игры. Все бусты временные, косметика — навсегда.
                </div>
            </div>
        </div>
    );
}