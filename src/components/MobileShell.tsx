import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { useUIStore } from '../state/uiStore';
import type { MobileCat, MobileTab } from '../state/uiStore';
import {
    BUILDINGS, RECIPES, ROBOTS, BELT, SPLITTER, TUNNEL, QUESTS, APP_VERSION, TOWERS, ENERGY_PACK,
} from '../game/config';
import { recipeText, robotPrice, questProgress, xpNeed } from '../game/economy';
import { isStorage, slotCount } from '../game/storage';
import { computeBonuses } from '../game/bonuses';
import { extraCost } from '../game/buildingCosts';
import { countItem } from '../state/inventory';
import { resolveGrid, supplyOf, fmtW } from '../game/power';
import { buildingTech, TECH_BY_ID, TECHS } from '../game/techs';
import { BUILDING_CATEGORIES, BUILDING_CATEGORY_MAP } from '../game/buildingCategories';
import type { BuildingCategory } from '../game/buildingCategories';
import { DIR_ARROW } from '../game/grid';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, ItemType, RobotKind } from '../game/types';
import './ui-extras.css';

const MQ = '(max-width: 900px)';

const CATS: { id: MobileCat; icon: string; name: string; color: string }[] = [
    { id: 'flow', icon: '🔗', name: 'Лента', color: '#4fd1c5' },
    { id: 'extract', icon: '⛏️', name: 'Добыча', color: BUILDING_CATEGORIES.extract.color },
    { id: 'production', icon: '🏭', name: 'Цеха', color: BUILDING_CATEGORIES.production.color },
    { id: 'storage', icon: '📦', name: 'Склады', color: BUILDING_CATEGORIES.storage.color },
    { id: 'energy', icon: '⚡', name: 'Энергия', color: BUILDING_CATEGORIES.energy.color },
    { id: 'science', icon: '🔬', name: 'Наука', color: BUILDING_CATEGORIES.science.color },
    { id: 'defense', icon: '🛡️', name: 'Оборона', color: BUILDING_CATEGORIES.defense.color },
    { id: 'decor', icon: '🌸', name: 'Декор', color: BUILDING_CATEGORIES.decor.color },
    { id: 'special', icon: '🌟', name: 'Особые', color: BUILDING_CATEGORIES.special.color },
    { id: 'robots', icon: '🤖', name: 'Роботы', color: '#63b3ed' },
];

function fmt(n: number): string {
    const v = Math.floor(Number.isFinite(n) ? n : 0);
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1) + 'M';
    if (v >= 10_000) return (v / 1000).toFixed(1) + 'k';
    return String(v);
}

export function MobileShell() {
    const [mobile, setMobile] = useState(false);
    const [now, setNow] = useState(Date.now());

    const tab = useUIStore((s) => s.tab);
    const setTab = useUIStore((s) => s.setTab);
    const cat = useUIStore((s) => s.cat);
    const setCat = useUIStore((s) => s.setCat);
    const questOpen = useUIStore((s) => s.questOpen);
    const setQuestOpen = useUIStore((s) => s.setQuestOpen);
    const setShopOpen = useUIStore((s) => s.setShopOpen);
    const setChangelogOpen = useUIStore((s) => s.setChangelogOpen);
    const setAuditOpen = useUIStore((s) => s.setAuditOpen);
    const setGridOpen = useUIStore((s) => s.setGridOpen);

    const money = useGameStore((s) => s.money);
    const energy = useGameStore((s) => s.energy);
    const level = useGameStore((s) => s.level);
    const xp = useGameStore((s) => s.xp);
    const muted = useGameStore((s) => s.muted);
    const speed = useGameStore((s) => s.speed);
    const mode = useGameStore((s) => s.mode);
    const tool = useGameStore((s) => s.tool);
    const beltDir = useGameStore((s) => s.beltDir);
    const buildings = useGameStore((s) => s.buildings);
    const belts = useGameStore((s) => s.belts);
    const splitters = useGameStore((s) => s.splitters);
    const tunnels = useGameStore((s) => s.tunnels);
    const tunnelDraft = useGameStore((s) => s.tunnelDraft);
    const robots = useGameStore((s) => s.robots);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const skillPoints = useGameStore((s) => s.skillPoints);
    const islandRadius = useGameStore((s) => s.islandRadius);
    const questIndex = useGameStore((s) => s.questIndex);
    const stats = useGameStore((s) => s.stats);
    const research = useGameStore((s) => s.research);

    const setMode = useGameStore((s) => s.setMode);
    const setTool = useGameStore((s) => s.setTool);
    const rotateBelt = useGameStore((s) => s.rotateBelt);
    const buyRobot = useGameStore((s) => s.buyRobot);
    const claimQuest = useGameStore((s) => s.claimQuest);
    const toggleMute = useGameStore((s) => s.toggleMute);
    const toggleSpeed = useGameStore((s) => s.toggleSpeed);
    const requestMarket = useGameStore((s) => s.requestMarket);
    const setTechOpen = useGameStore((s) => s.setTechOpen);
    const setSkillsOpen = useGameStore((s) => s.setSkillsOpen);
    const expandIsland = useGameStore((s) => s.expandIsland);
    const buyEnergy = useGameStore((s) => s.buyEnergy);
    const reset = useGameStore((s) => s.reset);

    const playerName = useAuthStore((s) => s.name);
    const user = useAuthStore((s) => s.user);
    const worldOwner = useAuthStore((s) => s.worldOwner);
    const switching = useAuthStore((s) => s.switching);
    const cloudSync = useAuthStore((s) => s.cloudSync);
    const setCloudSync = useAuthStore((s) => s.setCloudSync);
    const setAuthOpen = useAuthStore((s) => s.setModalOpen);
    const logoutAndClear = useAuthStore((s) => s.logoutAndClear);
    const switchAccount = useAuthStore((s) => s.switchAccount);
    const syncNow = useAuthStore((s) => s.syncNow);
    const loadFromCloud = useAuthStore((s) => s.loadFromCloud);
    const syncing = useAuthStore((s) => s.syncing);
    const lastSyncAt = useAuthStore((s) => s.lastSyncAt);
    const rename = useAuthStore((s) => s.rename);

    const [nameDraft, setNameDraft] = useState('');
    const [editingName, setEditingName] = useState(false);
    const [leaving, setLeaving] = useState(false);

    useEffect(() => {
        const mq = window.matchMedia(MQ);
        const apply = () => { setMobile(mq.matches); document.body.classList.toggle('is-mobile', mq.matches); };
        apply();
        mq.addEventListener('change', apply);
        return () => { mq.removeEventListener('change', apply); document.body.classList.remove('is-mobile'); };
    }, []);

    useEffect(() => {
        if (!mobile) return;
        const id = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(id);
    }, [mobile]);

    const bon = useMemo(() => computeBonuses(buildings, techs, skills, now), [buildings, techs, skills, now]);
    const mods = { supplyMul: bon.supplyMul, drawMul: bon.drawMul, batteryBonus: bon.batteryBonus };
    const supply = supplyOf(buildings, mods, now);
    const grid = resolveGrid(buildings, mods, energy, 1, now, new Set(buildings.map((b) => b.id)));
    const deficit = Math.max(0, grid.demand - supply);

    const quest = questIndex < QUESTS.length ? QUESTS[questIndex] : null;
    const questCur = quest ? Math.min(quest.target, questProgress(quest, { stats, buildings, belts, robots, level, money, islandRadius, techs }, now)) : 0;
    const questDone = quest ? questCur >= quest.target : false;
    const need = xpNeed(level);
    const growCost = Math.round(700 * Math.pow(1.9, Math.max(0, Math.round((islandRadius - 32) / 6))) * (1 - bon.expandDiscount));
    const canGrow = islandRadius < bon.maxRadius;
    const ammoStock = countItem('ammo');
    const towerCount = buildings.filter((b) => TOWERS[b.type] !== undefined).length;
    const net = bon.income - bon.upkeep;
    const tunnelUnlocked = techs.includes('mechanics');
    const owned = !!user && worldOwner === user.uid;
    const busy = syncing || switching || leaving;

    const buildList = useMemo(() => {
        if (cat === 'flow' || cat === 'robots') return [] as BuildingType[];
        return (Object.keys(BUILDINGS) as BuildingType[]).filter((t) => BUILDING_CATEGORY_MAP[t] === (cat as BuildingCategory));
    }, [cat]);

    if (!mobile) return null;

    const closeSheet = () => setTab(null);
    const pick = (t: BuildingType) => {
        unlockAudio();
        const active = tool?.kind === 'build' && tool.type === t;
        setTool(active ? null : { kind: 'build', type: t });
        if (!active) { setTab(null); sfx.rotate(); }
    };
    const pickFlow = (kind: 'belt' | 'splitter' | 'tunnel' | 'demolish') => {
        unlockAudio();
        const active = tool?.kind === kind;
        setTool(active ? null : ({ kind } as const));
        if (!active) { setTab(null); sfx.rotate(); }
    };
    const openModal = (fn: () => void) => { unlockAudio(); setTab(null); fn(); sfx.open(); };

    const doLogout = async () => {
        if (!window.confirm('Выйти? Остров сохранится в облако, экран начнётся заново.')) return;
        setLeaving(true);
        try { await logoutAndClear(); setTab(null); } finally { setLeaving(false); }
    };
    const doSwitch = async () => {
        if (!window.confirm('Сменить аккаунт? Текущий остров сохранится.')) return;
        setLeaving(true);
        try { setTab(null); await switchAccount(); } finally { setLeaving(false); }
    };

    const toolLabel = tool
        ? tool.kind === 'build' ? BUILDINGS[tool.type].icon + ' ' + BUILDINGS[tool.type].name
            : tool.kind === 'belt' ? '🔗 ' + DIR_ARROW[beltDir]
                : tool.kind === 'splitter' ? '🔀 ' + DIR_ARROW[beltDir]
                    : tool.kind === 'tunnel' ? (tunnelDraft ? '🕳️ выход' : '🕳️ вход')
                        : '🗑 Снос'
        : null;

    const tabBtn = (id: Exclude<MobileTab, null>, icon: string, label: string, badge?: number) => (
        <button className={'m-tab' + (tab === id ? ' on' : '')}
            onClick={() => { unlockAudio(); setTab(tab === id ? null : id); sfx.rotate(); }}>
            <span className="m-tab-ico">{icon}</span>
            <span className="m-tab-lbl">{label}</span>
            {badge !== undefined && badge > 0 && <span className="m-tab-badge">{badge}</span>}
        </button>
    );
    const actionTab = (icon: string, label: string, fn: () => void, badge?: number) => (
        <button className="m-tab" onClick={() => openModal(fn)}>
            <span className="m-tab-ico">{icon}</span>
            <span className="m-tab-lbl">{label}</span>
            {badge !== undefined && badge > 0 && <span className="m-tab-badge">{badge}</span>}
        </button>
    );

    return (
        <>
            <div className="m-top">
                <div className="m-bar">
                    <div className="m-stat money"><span className="m-stat-ico">💰</span><b>{fmt(money)}</b></div>
                    <div className="m-stat">
                        <span className="m-stat-ico">🔋</span>
                        <div className="m-stat-col">
                            <b>{energy.toFixed(0)}/{grid.cap}</b>
                            <div className="m-mini"><i className="e" style={{ width: (grid.cap > 0 ? energy / grid.cap : 0) * 100 + '%' }} /></div>
                        </div>
                    </div>
                    <div className="m-stat">
                        <span className="m-stat-ico">⭐</span>
                        <div className="m-stat-col">
                            <b>{level}</b>
                            <div className="m-mini"><i className="x" style={{ width: Math.min(100, (xp / need) * 100) + '%' }} /></div>
                        </div>
                    </div>
                    <button className="m-icon" onClick={() => { unlockAudio(); toggleMute(); }}>{muted ? '🔇' : '🔊'}</button>
                    <button className="m-icon" onClick={() => { unlockAudio(); toggleSpeed(); }}>{speed}×</button>
                    <button className={'m-icon' + (user ? ' ok' : '')}
                        onClick={() => { unlockAudio(); if (user) setTab('more'); else setAuthOpen(true); }}>{user ? '☁️' : '🔐'}</button>
                </div>

                <div className="m-name">
                    <span className="who">{user ? '👤 ' + (playerName || 'Игрок') : '🔐 Гость'}</span>
                    <span className={'pw' + (deficit > 0 ? ' bad' : '')}>⚡{fmtW(supply)} / 🔌{fmtW(grid.demand)}</span>
                </div>

                {quest ? (
                    <div className={'m-quest' + (questDone ? ' ready' : '')}>
                        <button className="m-quest-main" onClick={() => setQuestOpen(!questOpen)}>
                            <span className="m-quest-step">{questIndex + 1}/{QUESTS.length}</span>
                            <span className="m-quest-title">{quest.title}</span>
                            <span className="m-quest-num">{questCur}/{quest.target}</span>
                        </button>
                        {questDone && <button className="m-quest-claim" onClick={() => { unlockAudio(); if (claimQuest()) sfx.quest(); else sfx.error(); }}>Забрать</button>}
                        <div className="m-mini quest"><i className="q" style={{ width: (questCur / quest.target) * 100 + '%' }} /></div>
                        {questOpen && <div className="m-quest-hint">{quest.hint} · награда {quest.money}💰 {quest.xp}XP</div>}
                    </div>
                ) : (
                    <div className="m-quest ready"><span className="m-quest-main"><span className="m-quest-title">🏆 Все задачи выполнены</span></span></div>
                )}

                {research && TECH_BY_ID[research.id] && (
                    <div className="m-research">
                        <span>{TECH_BY_ID[research.id].icon} {TECH_BY_ID[research.id].name}</span>
                        <div className="m-mini res"><i className="r" style={{ width: Math.min(100, ((now - research.startedAt) / research.ms) * 100) + '%' }} /></div>
                        <b>{Math.max(0, Math.ceil((research.startedAt + research.ms - now) / 1000))}с</b>
                    </div>
                )}
            </div>

            <div className="m-dock">
                {tab === 'build' && (
                    <div className="m-sheet">
                        <div className="m-cats">
                            {CATS.map((c) => {
                                const count = c.id === 'flow' ? Object.keys(belts).length + Object.keys(splitters).length + Object.keys(tunnels).length
                                    : c.id === 'robots' ? robots.length
                                        : buildings.filter((b) => BUILDING_CATEGORY_MAP[b.type] === c.id).length;
                                return (
                                    <button key={c.id} className={'m-cat' + (cat === c.id ? ' on' : '')}
                                        style={cat === c.id ? { borderColor: c.color, color: c.color } : undefined}
                                        onClick={() => { unlockAudio(); setCat(c.id); sfx.rotate(); }}>
                                        <span>{c.icon}</span><i>{c.name}</i>{count > 0 && <em>{count}</em>}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="m-sheet-tools">
                            <button className="m-tool" onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>{DIR_ARROW[beltDir]} Поворот</button>
                            <button className={'m-tool danger' + (tool?.kind === 'demolish' ? ' on' : '')} onClick={() => pickFlow('demolish')}>🗑 Снос</button>
                            <span className="m-sheet-hint">{tool ? 'Тапни по карте' : 'Выбери объект'}</span>
                            <button className="m-tool close" onClick={closeSheet}>✕</button>
                        </div>

                        <div className="m-grid">
                            {cat === 'flow' && (
                                <>
                                    <button className={'m-card' + (tool?.kind === 'belt' ? ' on' : '')}
                                        disabled={level < BELT.unlockLevel || money < BELT.price} onClick={() => pickFlow('belt')}>
                                        <span className="m-card-ico">🔗</span><span className="m-card-name">Лента</span>
                                        <span className="m-card-meta">{level < BELT.unlockLevel ? 'ур. ' + BELT.unlockLevel : BELT.price + '💰'}</span>
                                    </button>
                                    <button className={'m-card' + (tool?.kind === 'splitter' ? ' on' : '')}
                                        disabled={level < SPLITTER.unlockLevel || money < SPLITTER.price} onClick={() => pickFlow('splitter')}>
                                        <span className="m-card-ico">🔀</span><span className="m-card-name">Тройник</span>
                                        <span className="m-card-meta">{SPLITTER.price}💰</span>
                                    </button>
                                    <button className={'m-card' + (tool?.kind === 'tunnel' ? ' on' : '')}
                                        disabled={!tunnelUnlocked || money < TUNNEL.price} onClick={() => pickFlow('tunnel')}>
                                        <span className="m-card-ico">🕳️</span><span className="m-card-name">Тоннель</span>
                                        <span className="m-card-meta">{tunnelUnlocked ? TUNNEL.price + '💰 · ' + bon.tunnelRange + 'кл' : '🔬 Механика'}</span>
                                    </button>
                                    <div className="m-note">
                                        Лента берёт груз <b>со спины</b>. Тоннель идёт <b>под</b> зданиями: тапни вход, затем выход по прямой до {bon.tunnelRange} клеток.
                                    </div>
                                </>
                            )}

                            {cat === 'robots' && (
                                <>
                                    {(['breaker', 'hauler'] as RobotKind[]).map((k) => {
                                        const cfg = ROBOTS[k];
                                        const count = robots.filter((r) => r.kind === k).length;
                                        const max = count >= cfg.max + bon.robotMax;
                                        const price = robotPrice(k, count);
                                        return (
                                            <button key={k} className="m-card" disabled={max || money < price}
                                                onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}>
                                                <span className="m-card-ico">{cfg.badge}</span>
                                                <span className="m-card-name">{cfg.name}{count > 0 ? ' ×' + count : ''}</span>
                                                <span className="m-card-meta">{max ? 'МАКС' : price + '💰'}</span>
                                            </button>
                                        );
                                    })}
                                    <button className="m-card locked" disabled>
                                        <span className="m-card-ico">🔒</span>
                                        <span className="m-card-name">Воины</span>
                                        <span className="m-card-meta">скоро</span>
                                    </button>
                                </>
                            )}

                            {cat !== 'flow' && cat !== 'robots' && buildList.map((t) => {
                                const cfg = BUILDINGS[t];
                                const r = RECIPES[t];
                                const gate = buildingTech(t);
                                const techLocked = !!gate && !techs.includes(gate);
                                const lvlLocked = !!cfg.unlockLevel && level < cfg.unlockLevel;
                                const locked = techLocked || lvlLocked;
                                const price = Math.round(cfg.price * (1 - bon.buildDiscount));
                                const active = tool?.kind === 'build' && tool.type === t;
                                const count = buildings.filter((b) => b.type === t).length;
                                const ec = extraCost(t);
                                const have = (it: ItemType) => countItem(it);
                                const short = have('frame') < ec.frame || have('glue') < ec.glue || have('tools') < ec.tools;
                                const meta = locked ? (techLocked && gate ? '🔬 ' + TECH_BY_ID[gate].name : 'ур. ' + cfg.unlockLevel)
                                    : isStorage(t) ? slotCount(t) + '×' + bon.slotCap
                                        : price + '💰' + (r ? ' · ' + fmtW(r.power) : '') + (ec.frame ? ' ' + ec.frame + '🔲' : '') + (ec.glue ? ' ' + ec.glue + '🩹' : '') + (ec.tools ? ' ' + ec.tools + '🛠️' : '');
                                return (
                                    <button key={t} className={'m-card' + (active ? ' on' : '') + (locked ? ' locked' : '')}
                                        disabled={locked || (!active && (money < price || short))}
                                        title={r ? recipeText(r) : cfg.name}
                                        onClick={() => { if (techLocked) { openModal(() => setTechOpen(true)); return; } pick(t); }}>
                                        <span className="m-card-ico">{locked ? '🔒' : cfg.icon}</span>
                                        <span className="m-card-name">{cfg.name}{count > 0 ? ' ×' + count : ''}</span>
                                        <span className="m-card-meta" style={!locked && short ? { color: '#ff8a8a' } : undefined}>{meta}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {tab === 'quests' && (
                    <div className="m-sheet">
                        <div className="m-sheet-tools">
                            <span className="m-sheet-hint">Путь от кирки до Мегапроекта</span>
                            <button className="m-tool close" onClick={closeSheet}>✕</button>
                        </div>
                        <div className="m-list">
                            {QUESTS.map((q, i) => {
                                const done = i < questIndex;
                                const current = i === questIndex;
                                const cur = current ? Math.min(q.target, questProgress(q, { stats, buildings, belts, robots, level, money, islandRadius, techs }, now)) : done ? q.target : 0;
                                return (
                                    <div key={q.id} className={'m-row' + (done ? ' done' : current ? ' cur' : ' lock')}>
                                        <span className="m-row-ico">{done ? '✅' : current ? '▶' : '🔒'}</span>
                                        <div className="m-row-body">
                                            <div className="m-row-title">{i + 1}. {q.title}</div>
                                            <div className="m-row-sub">{q.hint}</div>
                                            {current && <div className="m-mini quest"><i className="q" style={{ width: (cur / q.target) * 100 + '%' }} /></div>}
                                        </div>
                                        <div className="m-row-right">
                                            {current ? (
                                                <>
                                                    <b>{cur}/{q.target}</b>
                                                    <button className="m-mini-btn" disabled={cur < q.target}
                                                        onClick={() => { unlockAudio(); if (claimQuest()) sfx.quest(); else sfx.error(); }}>🎁 {q.money}</button>
                                                </>
                                            ) : <b>{done ? 'готово' : q.money + '💰'}</b>}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {tab === 'more' && (
                    <div className="m-sheet">
                        <div className="m-sheet-tools">
                            <span className="m-sheet-hint">Энергия, остров, аккаунт</span>
                            <button className="m-tool close" onClick={closeSheet}>✕</button>
                        </div>
                        <div className="m-list">
                            <div className={'m-row' + (deficit > 0 ? ' cur' : '')} style={deficit > 0 ? { borderColor: '#ff8a8a' } : undefined}>
                                <span className="m-row-ico">⚡</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Энергосеть и бюджет</div>
                                    <div className="m-row-sub">
                                        Выработка {fmtW(supply)} · потребление {fmtW(grid.demand)} · батарея {energy.toFixed(1)}/{grid.cap} Вт·ч
                                        {deficit > 0 ? ' · ДЕФИЦИТ ' + fmtW(deficit) : ''}
                                    </div>
                                </div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn" onClick={() => openModal(() => setGridOpen(true))}>Разбор</button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">🔋</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Заряд батареи</div>
                                    <div className="m-row-sub">+{ENERGY_PACK.amount} Вт·ч за {ENERGY_PACK.price} 💰</div>
                                </div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn" disabled={money < ENERGY_PACK.price || energy >= grid.cap}
                                        onClick={() => { unlockAudio(); if (buyEnergy()) sfx.buy(); else sfx.error(); }}>Зарядить</button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">💰</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Баланс в минуту</div>
                                    <div className="m-row-sub">Доход {bon.income} · содержание {bon.upkeep}</div>
                                </div>
                                <div className="m-row-right"><b style={{ color: net >= 0 ? '#7ef0b2' : '#ff8a8a' }}>{net >= 0 ? '+' : ''}{net}</b></div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">🗺</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Территория {islandRadius}/{bon.maxRadius}</div>
                                    <div className="m-row-sub">Мореплавание и Спутники поднимают предел</div>
                                </div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn" disabled={!canGrow || money < growCost}
                                        onClick={() => { unlockAudio(); if (expandIsland()) sfx.level(); else sfx.error(); }}>
                                        {canGrow ? '+6 · ' + fmt(growCost) : 'МАКС'}
                                    </button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">🎯</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Боезапас</div>
                                    <div className="m-row-sub">{towerCount > 0 ? 'Башен ' + towerCount + ' · 1 🎯 за выстрел' : 'Арсенал: сталь + уголь → 8 🎯'}</div>
                                </div>
                                <div className="m-row-right"><b style={{ color: ammoStock > 0 ? '#7ef0b2' : '#ff8a8a' }}>{ammoStock} 🎯</b></div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">👤</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">{user ? (playerName || 'Игрок') : 'Вход в аккаунт'}</div>
                                    <div className="m-row-sub">
                                        {user
                                            ? (switching ? 'Смена мира…' : syncing ? 'Синхронизация…' : lastSyncAt ? 'Сохранено ' + new Date(lastSyncAt).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : 'Облако готово')
                                            : 'Имя и облачные сохранения'}
                                        {user && !owned ? ' · ⚠ чужой остров' : ''}
                                    </div>
                                    {editingName && (
                                        <div style={{ display: 'flex', gap: 5, marginTop: 5 }}>
                                            <input className="name-edit" value={nameDraft} maxLength={24} onChange={(e) => setNameDraft(e.target.value)} />
                                            <button className="m-mini-btn" onClick={() => { void rename(nameDraft); setEditingName(false); sfx.quest(); }}>OK</button>
                                        </div>
                                    )}
                                </div>
                                <div className="m-row-right">
                                    {user ? (
                                        <>
                                            <button className="m-mini-btn" onClick={() => { setNameDraft(playerName); setEditingName(!editingName); }}>✎</button>
                                            <label className="m-switch"><input type="checkbox" checked={cloudSync} onChange={(e) => setCloudSync(e.target.checked)} /><span /></label>
                                        </>
                                    ) : <button className="m-mini-btn" onClick={() => { unlockAudio(); setAuthOpen(true); }}>Войти</button>}
                                </div>
                            </div>

                            {user && (
                                <>
                                    <div className="m-row">
                                        <span className="m-row-ico">💾</span>
                                        <div className="m-row-body">
                                            <div className="m-row-title">Облако</div>
                                            <div className="m-row-sub">Авто каждые 15 с и при закрытии</div>
                                        </div>
                                        <div className="m-row-right">
                                            <button className="m-mini-btn" disabled={busy || !owned} onClick={() => { unlockAudio(); void syncNow(); }}>{syncing ? '⏳' : '⬆'}</button>
                                            <button className="m-mini-btn" disabled={busy} onClick={() => { unlockAudio(); void loadFromCloud(); }}>⬇</button>
                                        </div>
                                    </div>

                                    <div className="m-row">
                                        <span className="m-row-ico">🔄</span>
                                        <div className="m-row-body">
                                            <div className="m-row-title">Сменить аккаунт</div>
                                            <div className="m-row-sub">Остров сохранится, экран очистится</div>
                                        </div>
                                        <div className="m-row-right">
                                            <button className="m-mini-btn" disabled={busy} onClick={() => { unlockAudio(); void doSwitch(); }}>Сменить</button>
                                        </div>
                                    </div>

                                    <div className="m-row">
                                        <span className="m-row-ico">🚪</span>
                                        <div className="m-row-body">
                                            <div className="m-row-title">Выйти из аккаунта</div>
                                            <div className="m-row-sub">Прогресс останется в облаке</div>
                                        </div>
                                        <div className="m-row-right">
                                            <button className="m-mini-btn danger" disabled={busy} onClick={() => { unlockAudio(); void doLogout(); }}>
                                                {leaving ? '⏳' : 'Выйти'}
                                            </button>
                                        </div>
                                    </div>
                                </>
                            )}

                            <div className="m-row">
                                <span className="m-row-ico">🧪</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Аудит экономики</div>
                                    <div className="m-row-sub">Цепочки, маржа, достижимость</div>
                                </div>
                                <div className="m-row-right"><button className="m-mini-btn" onClick={() => openModal(() => setAuditOpen(true))}>Открыть</button></div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">📋</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Журнал версий · v{APP_VERSION}</div>
                                    <div className="m-row-sub">Что изменилось</div>
                                </div>
                                <div className="m-row-right"><button className="m-mini-btn" onClick={() => openModal(() => setChangelogOpen(true))}>Открыть</button></div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">🛒</span>
                                <div className="m-row-body"><div className="m-row-title">Магазин</div><div className="m-row-sub">Бусты и косметика</div></div>
                                <div className="m-row-right"><button className="m-mini-btn" onClick={() => openModal(() => setShopOpen(true))}>Открыть</button></div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">↺</span>
                                <div className="m-row-body"><div className="m-row-title">Новая игра</div><div className="m-row-sub">Сбросит остров</div></div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn danger" onClick={() => { unlockAudio(); if (window.confirm('Сбросить прогресс?')) reset(); }}>Сброс</button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="m-mode">
                    <button className={'m-seg' + (mode === 'move' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('move'); sfx.rotate(); }}>🖱️ Движение</button>
                    <button className={'m-seg break' + (mode === 'break' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('break'); sfx.rotate(); }}>⛏️ Добыча</button>
                    {toolLabel && (
                        <div className="m-placing">
                            <span>{toolLabel}</span>
                            {(tool?.kind === 'belt' || tool?.kind === 'splitter') && <button onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>{DIR_ARROW[beltDir]}</button>}
                            <button className="x" onClick={() => { unlockAudio(); setTool(null); useGameStore.getState().cancelTunnel(); sfx.error(); }}>✕</button>
                        </div>
                    )}
                </div>

                <div className="m-tabs">
                    {tabBtn('build', '🏗️', 'Стройка')}
                    {tabBtn('quests', '🎯', 'Задачи', questDone ? 1 : 0)}
                    {actionTab('📡', 'Рынок', () => requestMarket())}
                    {actionTab('🔬', 'Наука', () => setTechOpen(true), TECHS.filter((t) => !techs.includes(t.id) && t.req.every((r) => techs.includes(r))).length)}
                    {actionTab('🎓', 'Навыки', () => setSkillsOpen(true), skillPoints)}
                    {tabBtn('more', '⚙️', 'Ещё')}
                </div>
            </div>
        </>
    );
}