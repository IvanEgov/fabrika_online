import type { Skills, SkillKey, TechId } from './types';
import { MAP_RADIUS, MAX_RADIUS, EXPAND_STEP, EXPAND_BASE_COST, EXPAND_GROWTH, ROBOTS, SKILL_MAX } from './config';
import { techEffects } from './techs';
import { SKILLS, SKILL_BY_KEY } from './skillCategories';

export function emptySkills(): Skills {
    const s = {} as Skills;
    for (const def of SKILLS) s[def.key] = 0;
    return s;
}

export function totalSpent(s: Skills): number {
    let total = 0;
    for (const def of SKILLS) total += s[def.key] ?? 0;
    return total;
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
    const hw = (radius * Math.sqrt(3)) / 2;
    let n = 0;
    for (let x = -half; x <= half; x++) {
        for (let y = -radius; y <= radius; y++) {
            const ax = Math.abs(x);
            const ay = Math.abs(y);
            if (ay <= radius / 2 ? ax <= hw : ax <= (radius - ay) * Math.sqrt(3)) n++;
        }
    }
    return n;
}

export function playerDamage(s: Skills): number {
    return 1 + Math.floor((s.power ?? 0) / 2);
}

export function playerSpeedMul(s: Skills): number {
    return 1 + (s.speed ?? 0) * 0.08 + (s.teleport ?? 0) * 0.05;
}

export function robotSpeedMul(s: Skills): number {
    return 1 + (s.robot_speed ?? 0) * 0.05 + (s.pathfinding ?? 0) * 0.03 + (s.logistics_master ?? 0) * 0.06;
}

export function haulerCarry(s: Skills, techs: TechId[] = []): number {
    return ROBOTS.hauler.carry + Math.floor((s.carry_capacity ?? 0) / 2) + techEffects(techs).carryBonus;
}

export function tradeBonus(s: Skills): number {
    return (s.trade ?? 0) * 0.04;
}

export function skillValue(key: SkillKey, s: Skills): string {
    const def = SKILL_BY_KEY[key];
    if (!def) return '';
    const lvl = s[key] ?? 0;
    const eff = def.effects(lvl);
    const first = Object.entries(eff)[0];
    if (!first) return String(lvl);
    const [name, val] = first;
    if (typeof val === 'number') {
        return name + ': ' + (val >= 1 && val <= 3 ? '×' + val.toFixed(2) : String(Math.round(val * 100) / 100));
    }
    return String(val);
}

export function skillNext(key: SkillKey, s: Skills): string {
    const next: Skills = { ...s, [key]: Math.min(SKILL_MAX, (s[key] ?? 0) + 1) };
    return skillValue(key, next);
}