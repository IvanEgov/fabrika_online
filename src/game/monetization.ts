export interface ShopItem {
    id: string;
    name: string;
    icon: string;
    desc: string;
    priceRub: number;      // Цена в рублях
    priceCoins?: number;   // Альтернатива в игровой валюте
    category: 'boost' | 'cosmetic' | 'convenience' | 'premium';
    effect?: Record<string, number>;
}

export const SHOP_ITEMS: ShopItem[] = [
    // === Бусты ===
    { id: 'boost_2x_1h', name: 'Ускорение 2× (1 час)', icon: '⚡', desc: 'Всё в 2 раза быстрее на 60 минут', priceRub: 99, category: 'boost', effect: { speedMul: 2, durationMin: 60 } },
    { id: 'boost_money_2x', name: 'Двойная выручка (1 час)', icon: '💰', desc: 'Продавайте за 2× цену', priceRub: 149, category: 'boost', effect: { sellMul: 2, durationMin: 60 } },
    { id: 'boost_research', name: 'Быстрая наука (1 час)', icon: '🔬', desc: 'Исследования в 3 раза быстрее', priceRub: 199, category: 'boost', effect: { researchMul: 3, durationMin: 60 } },
    { id: 'instant_complete', name: 'Мгновенное завершение', icon: '⏩', desc: 'Завершить одну стройку или исследование сразу', priceRub: 49, category: 'boost' },

    // === Удобство ===
    { id: 'auto_collect', name: 'Автосбор (24 часа)', icon: '🤖', desc: 'Роботы собирают ресурсы без вас', priceRub: 249, category: 'convenience', effect: { durationMin: 1440 } },
    { id: 'extra_robot', name: '+1 робот навсегда', icon: '🦾', desc: 'Дополнительный слот робота', priceRub: 299, category: 'convenience' },
    { id: 'extra_island', name: 'Новый остров', icon: '🏝️', desc: 'Открыть один из 11 островов', priceRub: 499, category: 'convenience' },
    { id: 'vip_status', name: 'VIP статус', icon: '👑', desc: 'Золотая рамка, +10% ко всему навсегда', priceRub: 999, category: 'premium', effect: { allBonus: 0.1 } },

    // === Косметика ===
    { id: 'skin_golden_player', name: 'Золотой персонаж', icon: '✨', desc: 'Скин персонажа из золота', priceRub: 149, category: 'cosmetic' },
    { id: 'skin_rainbow_belts', name: 'Радужные ленты', icon: '🌈', desc: 'Все конвейеры переливаются', priceRub: 199, category: 'cosmetic' },
    { id: 'theme_night', name: 'Ночная тема', icon: '🌙', desc: 'Тёмное оформление острова', priceRub: 99, category: 'cosmetic' },
    { id: 'theme_snow', name: 'Зимний остров', icon: '❄️', desc: 'Снег и северное сияние', priceRub: 249, category: 'cosmetic' },
    { id: 'pet_cat', name: 'Питомец: Кот', icon: '🐱', desc: 'Мурлычет и следует за вами', priceRub: 129, category: 'cosmetic' },
    { id: 'pet_dog', name: 'Питомец: Пёс', icon: '🐕', desc: 'Помогает собирать ресурсы', priceRub: 129, category: 'cosmetic' },
];

export const SHOP_CATEGORIES = [
    { id: 'boost', name: 'Бусты', icon: '⚡' },
    { id: 'convenience', name: 'Удобство', icon: '🤖' },
    { id: 'premium', name: 'Премиум', icon: '👑' },
    { id: 'cosmetic', name: 'Косметика', icon: '🎨' },
];