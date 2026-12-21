import type { Skills, SkillKey, TechId } from './types';
import { MAP_RADIUS, MAX_RADIUS, EXPAND_STEP, EXPAND_BASE_COST, EXPAND_GROWTH, ROBOTS, SKILL_MAX } from './config';
import { techEffects } from './techs';

export function emptySkills(): Skills {
    return { power: 0, speed: 0, logistics: 0, trade: 0 };
}

export function totalSpent(s: Skills): number {
    return s.power + s.speed + s.logistics + s.trade;
}

export function expansionTier(radius: number): number {
    return Math.max(0, Math.round((radius - MAP_RADIUS) / EXPAND_STEP));
}

export function expansionCost(radius: number): number {
    return Math.round(EXPAND_BASE_COST * Math.pow(EXPAND_GROWTH, expansionTier(radius)));
}

export function canExpand(radius: number): boolean {
    return radius < MAX_RADIUS;
}

export function nextRadius(radius: number): number {
    return Math.min(MAX_RADIUS, radius + EXPAND_STEP);
}

export function islandArea(radius: number): number {
    const half = Math.ceil(radius * Math.sqrt(3) / 2);
    const hw = radius * Math.sqrt(3) / 2;
    let n = 0;
    for (let x = -half; x <= half; x++) {
        for (let y = -radius; y <= radius; y++) {
            const ax = Math.abs(x);
            const ay = Math.abs(y);
            const inside = ay <= radius / 2 ? ax <= hw : ax <= (radius - ay) * Math.sqrt(3);
            if (inside) n++;
        }
    }
    return n;
}

export function playerDamage(s: Skills): number {
    return 1 + Math.floor(s.power / 2);
}

export function playerSpeedMul(s: Skills): number {
    return 1 + s.speed * 0.08;
}

export function robotSpeedMul(s: Skills): number {
    return 1 + s.logistics * 0.1;
}

export function haulerCarry(s: Skills, techs: TechId[] = []): number {
    return ROBOTS.hauler.carry + Math.floor(s.logistics / 2) + techEffects(techs).carryBonus;
}

export function tradeBonus(s: Skills): number {
    return s.trade * 0.04;
}

export function skillValue(key: SkillKey, s: Skills): string {
    switch (key) {
        case 'power': return 'урон ' + playerDamage(s);
        case 'speed': return 'скорость ×' + playerSpeedMul(s).toFixed(2);
        case 'logistics': return 'роботы ×' + robotSpeedMul(s).toFixed(1) + ' · груз ' + haulerCarry(s);
        case 'trade': return 'выручка +' + Math.round(tradeBonus(s) * 100) + '%';
    }
}

export function skillNext(key: SkillKey, s: Skills): string {
    const next: Skills = { ...s, [key]: Math.min(SKILL_MAX, s[key] + 1) };
    return skillValue(key, next);
}