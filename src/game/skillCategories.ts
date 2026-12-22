import type { SkillKey } from './types';

export type SkillCategory = 'production' | 'logistics' | 'economy' | 'science' | 'combat';

export interface SkillDef {
    key: SkillKey;
    name: string;
    icon: string;
    category: SkillCategory;
    desc: string;
    max: number;
    // Эффекты: функция возвращает модификаторы
    effects: (level: number) => Record<string, number>;
}

export const SKILL_CATEGORIES: Record<SkillCategory, { name: string; icon: string; color: string }> = {
    production: { name: 'Производство', icon: '🏭', color: '#f6ad55' },
    logistics: { name: 'Логистика', icon: '🚚', color: '#63b3ed' },
    economy: { name: 'Экономика', icon: '💰', color: '#ffd700' },
    science: { name: 'Наука', icon: '🔬', color: '#b794f4' },
    combat: { name: 'Оборона', icon: '⚔️', color: '#ff8a8a' },
};

export const SKILLS: SkillDef[] = [
    // ===== ПРОИЗВОДСТВО (10 навыков) =====
    { key: 'power', name: 'Сила удара', icon: '💥', category: 'production', desc: 'Урон по узлам +1 за 2 очка', max: 10, effects: (l) => ({ damage: 1 + Math.floor(l / 2) }) },
    { key: 'mining_speed', name: 'Скорость добычи', icon: '⛏️', category: 'production', desc: 'Удар каждые 0.5с быстрее за уровень', max: 10, effects: (l) => ({ hitMs: Math.max(200, 480 - l * 30) }) },
    { key: 'craft_speed', name: 'Быстрое производство', icon: '⚙️', category: 'production', desc: '+5% скорость цехов за уровень', max: 10, effects: (l) => ({ prodSpeed: 1 + l * 0.05 }) },
    { key: 'yield_boost', name: 'Обильный урожай', icon: '🌾', category: 'production', desc: '+5% шанс дополнительного ресурса', max: 10, effects: (l) => ({ bonusDropChance: l * 0.05 }) },
    { key: 'energy_eff', name: 'Энергоэффективность', icon: '🔋', category: 'production', desc: '-2% потребление энергии за уровень', max: 10, effects: (l) => ({ energyMul: Math.max(0.5, 1 - l * 0.02) }) },
    { key: 'furnace_master', name: 'Мастер печей', icon: '🔥', category: 'production', desc: '+10% выход печей за уровень', max: 10, effects: (l) => ({ furnaceBonus: 1 + l * 0.1 }) },
    { key: 'smelter_master', name: 'Мастер плавки', icon: '🔩', category: 'production', desc: '+10% выход плавилен за уровень', max: 10, effects: (l) => ({ smelterBonus: 1 + l * 0.1 }) },
    { key: 'lab_master', name: 'Мастер лаборатории', icon: '⚗️', category: 'production', desc: '+10% выход лабораторий за уровень', max: 10, effects: (l) => ({ labBonus: 1 + l * 0.1 }) },
    { key: 'auto_boost', name: 'Автоматизация', icon: '🤖', category: 'production', desc: '+5% эффективность бустов за уровень', max: 10, effects: (l) => ({ boostEff: 1 + l * 0.05 }) },
    { key: 'overclock', name: 'Разгон', icon: '⚡', category: 'production', desc: 'Открывает разгон зданий за энергию', max: 5, effects: (l) => ({ overclockPower: l * 0.1 }) },

    // ===== ЛОГИСТИКА (10 навыков) =====
    { key: 'speed', name: 'Ноги', icon: '🏃', category: 'logistics', desc: '+8% скорость персонажа за уровень', max: 10, effects: (l) => ({ moveSpeed: 1 + l * 0.08 }) },
    { key: 'robot_speed', name: 'Быстрые роботы', icon: '🤖', category: 'logistics', desc: '+5% скорость роботов за уровень', max: 10, effects: (l) => ({ robotSpeed: 1 + l * 0.05 }) },
    { key: 'carry_capacity', name: 'Грузоподъёмность', icon: '📦', category: 'logistics', desc: '+1 к грузу носильщика за 2 уровня', max: 10, effects: (l) => ({ carry: 4 + Math.floor(l / 2) }) },
    { key: 'belt_speed', name: 'Скорость лент', icon: '🔗', category: 'logistics', desc: '+5% скорость конвейеров за уровень', max: 10, effects: (l) => ({ beltSpeed: 1 + l * 0.05 }) },
    { key: 'belt_capacity', name: 'Пропускная способность', icon: '📊', category: 'logistics', desc: '+10% поток лент за уровень', max: 10, effects: (l) => ({ beltFlow: 1 + l * 0.1 }) },
    { key: 'robot_count', name: 'Армия машин', icon: '🦾', category: 'logistics', desc: '+1 к лимиту роботов за 3 уровня', max: 9, effects: (l) => ({ robotBonus: Math.floor(l / 3) }) },
    { key: 'pathfinding', name: 'Умные маршруты', icon: '🧭', category: 'logistics', desc: 'Роботы выбирают кратчайший путь', max: 5, effects: (l) => ({ pathIQ: l }) },
    { key: 'storage_eff', name: 'Плотное хранение', icon: '🗃️', category: 'logistics', desc: '+10 слот в каждом складе за уровень', max: 10, effects: (l) => ({ slotBonus: l * 10 }) },
    { key: 'logistics_master', name: 'Логистический гений', icon: '🚛', category: 'logistics', desc: '+15% эффективность носильщиков', max: 10, effects: (l) => ({ haulerBonus: 1 + l * 0.15 }) },
    { key: 'teleport', name: 'Телепортация', icon: '🌀', category: 'logistics', desc: 'Мгновенное перемещение к терминалу', max: 3, effects: (l) => ({ teleportLevel: l }) },

    // ===== ЭКОНОМИКА (10 навыков) =====
    { key: 'trade', name: 'Торговля', icon: '💰', category: 'economy', desc: '+4% выручка на рынке за уровень', max: 10, effects: (l) => ({ tradeBonus: l * 0.04 }) },
    { key: 'haggle', name: 'Торг', icon: '🤝', category: 'economy', desc: '-3% спред покупки за уровень', max: 10, effects: (l) => ({ spread: Math.max(1.0, 1.15 - l * 0.015) }) },
    { key: 'market_insight', name: 'Инсайт рынка', icon: '📈', category: 'economy', desc: 'Видно тренды цен на 5 мин вперёд', max: 5, effects: (l) => ({ insight: l }) },
    { key: 'tax_free', name: 'Налоговые льготы', icon: '🏛️', category: 'economy', desc: '+5% доход без комиссий за уровень', max: 10, effects: (l) => ({ taxBonus: l * 0.05 }) },
    { key: 'investment', name: 'Инвестиции', icon: '💼', category: 'economy', desc: 'Пассивный доход 1💰/мин за уровень', max: 10, effects: (l) => ({ passive: l }) },
    { key: 'bulk_buy', name: 'Оптовые закупки', icon: '🛒', category: 'economy', desc: '-10% цены на рынке за уровень', max: 10, effects: (l) => ({ bulkDiscount: l * 0.02 }) },
    { key: 'export_master', name: 'Мастер экспорта', icon: '📡', category: 'economy', desc: '+15% доход от экспорта за уровень', max: 10, effects: (l) => ({ exportBonus: 1 + l * 0.15 }) },
    { key: 'quest_reward', name: 'Награды квестов', icon: '🎁', category: 'economy', desc: '+10% награды за квесты за уровень', max: 10, effects: (l) => ({ questBonus: 1 + l * 0.1 }) },
    { key: 'research_fund', name: 'Фондирование науки', icon: '🔬', category: 'economy', desc: '-5% стоимость исследований за уровень', max: 10, effects: (l) => ({ researchDiscount: Math.max(0.5, 1 - l * 0.05) }) },
    { key: 'island_tycoon', name: 'Магнат острова', icon: '🏝️', category: 'economy', desc: '-10% стоимость расширения острова', max: 10, effects: (l) => ({ expandDiscount: Math.max(0.5, 1 - l * 0.05) }) },

    // ===== НАУКА (5 навыков) =====
    { key: 'research_speed', name: 'Быстрая наука', icon: '⚡', category: 'science', desc: '+10% скорость исследований за уровень', max: 10, effects: (l) => ({ researchSpeed: 1 + l * 0.1 }) },
    { key: 'xp_boost', name: 'Ускоренное обучение', icon: '🎓', category: 'science', desc: '+10% опыта за уровень', max: 10, effects: (l) => ({ xpMul: 1 + l * 0.1 }) },
    { key: 'discovery', name: 'Открытия', icon: '🔍', category: 'science', desc: '+5% шанс бонусной технологии', max: 10, effects: (l) => ({ discoveryChance: l * 0.05 }) },
    { key: 'blueprint', name: 'Чертежи', icon: '📐', category: 'science', desc: '-10% стоимость зданий за уровень', max: 10, effects: (l) => ({ buildDiscount: Math.max(0.5, 1 - l * 0.03) }) },
    { key: 'innovation', name: 'Инновации', icon: '💡', category: 'science', desc: '+1 очко навыка за исследование', max: 5, effects: (l) => ({ innovationPoints: l }) },

    // ===== ОБОРОНА (5 навыков) =====
    { key: 'defense', name: 'Оборона', icon: '🛡️', category: 'combat', desc: '+10% прочность построек за уровень', max: 10, effects: (l) => ({ defense: 1 + l * 0.1 }) },
    { key: 'wall_master', name: 'Мастер стен', icon: '🧱', category: 'combat', desc: 'Открывает стены и укрепления', max: 5, effects: (l) => ({ wallLevel: l }) },
    { key: 'trap_master', name: 'Мастер ловушек', icon: '🪤', category: 'combat', desc: 'Открывает ловушки для монстров', max: 5, effects: (l) => ({ trapLevel: l }) },
    { key: 'guard_robots', name: 'Боевые роботы', icon: '🤖', category: 'combat', desc: '+1 к лимиту боевых роботов', max: 5, effects: (l) => ({ guardBonus: l }) },
    { key: 'alertness', name: 'Бдительность', icon: '👁️', category: 'combat', desc: '+10 сек предупреждение о рейде', max: 10, effects: (l) => ({ alertTime: l * 10 }) },
];

export const SKILL_BY_KEY = Object.fromEntries(SKILLS.map((s) => [s.key, s])) as Record<SkillKey, SkillDef>;

export function getSkillEffects(skills: Record<SkillKey, number>): Record<string, number> {
    const total: Record<string, number> = {};
    for (const def of SKILLS) {
        const lvl = skills[def.key] ?? 0;
        if (lvl === 0) continue;
        const eff = def.effects(lvl);
        for (const [k, v] of Object.entries(eff)) {
            total[k] = (total[k] ?? 0) + v;
        }
    }
    return total;
}