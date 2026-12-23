import { useEffect, useMemo, useState } from 'react';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { useUIStore } from '../state/uiStore';
import type { MobileCat, MobileTab } from '../state/uiStore';
import {
    BUILDINGS, RECIPES, ROBOTS, BELT, SPLITTER, QUESTS, MAX_RADIUS, APP_VERSION, TOWERS,
} from '../game/config';
import { recipeText, robotPrice, questProgress, xpNeed } from '../game/economy';
import { isStorage, slotCount, storageEnergy } from '../game/storage';
import { computeBonuses } from '../game/bonuses';
import { extraCost } from '../game/buildingCosts';
import { countItem } from '../state/inventory';
import { buildingTech, TECH_BY_ID, TECHS } from '../game/techs';
import { BUILDING_CATEGORIES, BUILDING_CATEGORY_MAP } from '../game/buildingCategories';
import type { BuildingCategory } from '../game/buildingCategories';
import { DIR_ARROW } from '../game/grid';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, ItemType, RobotKind } from '../game/types';

const MQ = '(max-width: 900px)';

const CATS: { id: MobileCat; icon: string; name: string; color: string }[] = [
    { id: 'extract', icon: '⛏️', name: 'Добыча', color: BUILDING_CATEGORIES.extract.color },
    { id: 'production', icon: '🏭', name: 'Цеха', color: BUILDING_CATEGORIES.production.color },
    { id: 'flow', icon: '🔗', name: 'Ленты', color: '#4fd1c5' },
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
    const robots = useGameStore((s) => s.robots);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const skillPoints = useGameStore((s) => s.skillPoints);
    const islandRadius = useGameStore((s) => s.islandRadius);
    const questIndex = useGameStore((s) => s.questIndex);
    const stats = useGameStore((s) => s.stats);
    const research = useGameStore((s) => s.research);
    const inventory = useGameStore((s) => s.inventory);
    const cloudBusy = useGameStore((s) => s.cloudBusy);
    const cloudMsg = useGameStore((s) => s.cloudMsg);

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
    const cloudSave = useGameStore((s) => s.cloudSave);
    const cloudLoad = useGameStore((s) => s.cloudLoad);
    const reset = useGameStore((s) => s.reset);

    const user = useAuthStore((s) => s.user);
    const cloudSync = useAuthStore((s) => s.cloudSync);
    const setCloudSync = useAuthStore((s) => s.setCloudSync);
    const setAuthOpen = useAuthStore((s) => s.setModalOpen);
    const logout = useAuthStore((s) => s.logoutAndClear);

    useEffect(() => {
        const mq = window.matchMedia(MQ);
        const apply = () => {
            setMobile(mq.matches);
            document.body.classList.toggle('is-mobile', mq.matches);
        };
        apply();
        mq.addEventListener('change', apply);
        return () => {
            mq.removeEventListener('change', apply);
            document.body.classList.remove('is-mobile');
        };
    }, []);

    useEffect(() => {
        if (!mobile) return;
        const id = setInterval(() => setNow(Date.now()), 500);
        return () => clearInterval(id);
    }, [mobile]);

    const bon = useMemo(
        () => computeBonuses(buildings, techs, skills, now),
        [buildings, techs, skills, now],
    );

    const quest = questIndex < QUESTS.length ? QUESTS[questIndex] : null;
    const questCur = quest
        ? Math.min(quest.target, questProgress(quest, { stats, buildings, belts, robots, level, money, islandRadius, techs }, now))
        : 0;
    const questDone = quest ? questCur >= quest.target : false;
    const need = xpNeed(level);
    const growCost = Math.round(700 * Math.pow(1.9, Math.max(0, Math.round((islandRadius - 32) / 6))) * (1 - bon.expandDiscount));
    const canGrow = islandRadius < MAX_RADIUS;
    const ammoStock = countItem('ammo');
    const towerCount = buildings.filter((b) => TOWERS[b.type] !== undefined).length;

    const buildList = useMemo(() => {
        if (cat === 'flow' || cat === 'robots') return [] as BuildingType[];
        return (Object.keys(BUILDINGS) as BuildingType[]).filter(
            (t) => BUILDING_CATEGORY_MAP[t] === (cat as BuildingCategory),
        );
    }, [cat]);

    if (!mobile) return null;

    const closeSheet = () => setTab(null);
    const pick = (t: BuildingType) => {
        unlockAudio();
        const active = tool?.kind === 'build' && tool.type === t;
        setTool(active ? null : { kind: 'build', type: t });
        if (!active) { setTab(null); sfx.rotate(); }
    };
    const pickFlow = (kind: 'belt' | 'splitter' | 'demolish') => {
        unlockAudio();
        const active = tool?.kind === kind;
        setTool(active ? null : ({ kind } as const));
        if (!active) { setTab(null); sfx.rotate(); }
    };
    const openModal = (fn: () => void) => {
        unlockAudio();
        setTab(null);
        fn();
        sfx.open();
    };

    const toolLabel = tool
        ? tool.kind === 'build'
            ? BUILDINGS[tool.type].icon + ' ' + BUILDINGS[tool.type].name
            : tool.kind === 'belt'
                ? '🔗 Лента ' + DIR_ARROW[beltDir]
                : tool.kind === 'splitter'
                    ? '🔀 Тройник ' + DIR_ARROW[beltDir]
                    : '🗑 Снос'
        : null;

    const tabBtn = (id: Exclude<MobileTab, null>, icon: string, label: string, badge?: number) => (
        <button
            className={'m-tab' + (tab === id ? ' on' : '')}
            onClick={() => { unlockAudio(); setTab(tab === id ? null : id); sfx.rotate(); }}
        >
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
                    <div className="m-stat money">
                        <span className="m-stat-ico">💰</span>
                        <b>{fmt(money)}</b>
                    </div>
                    <div className="m-stat">
                        <span className="m-stat-ico">⚡</span>
                        <div className="m-stat-col">
                            <b>{energy}/{bon.energyCap}</b>
                            <div className="m-mini"><i className="e" style={{ width: (bon.energyCap > 0 ? energy / bon.energyCap : 0) * 100 + '%' }} /></div>
                        </div>
                    </div>
                    <div className="m-stat">
                        <span className="m-stat-ico">⭐</span>
                        <div className="m-stat-col">
                            <b>{level}</b>
                            <div className="m-mini"><i className="x" style={{ width: Math.min(100, (xp / need) * 100) + '%' }} /></div>
                        </div>
                    </div>
                    <button className="m-icon" onClick={() => { unlockAudio(); toggleMute(); }} title="Звук">
                        {muted ? '🔇' : '🔊'}
                    </button>
                    <button className="m-icon" onClick={() => { unlockAudio(); toggleSpeed(); }} title="Скорость">
                        {speed}×
                    </button>
                    <button
                        className={'m-icon' + (user ? ' ok' : '')}
                        onClick={() => { unlockAudio(); if (user) setTab('more'); else setAuthOpen(true); }}
                        title="Аккаунт"
                    >
                        {user ? '☁️' : '🔐'}
                    </button>
                </div>

                {quest ? (
                    <div className={'m-quest' + (questDone ? ' ready' : '')}>
                        <button className="m-quest-main" onClick={() => setQuestOpen(!questOpen)}>
                            <span className="m-quest-step">{questIndex + 1}/{QUESTS.length}</span>
                            <span className="m-quest-title">{quest.title}</span>
                            <span className="m-quest-num">{questCur}/{quest.target}</span>
                        </button>
                        {questDone && (
                            <button className="m-quest-claim" onClick={() => { unlockAudio(); if (claimQuest()) sfx.quest(); else sfx.error(); }}>
                                Забрать
                            </button>
                        )}
                        <div className="m-mini quest"><i className="q" style={{ width: (questCur / quest.target) * 100 + '%' }} /></div>
                        {questOpen && <div className="m-quest-hint">{quest.hint} · награда {quest.money}💰 {quest.xp}XP</div>}
                    </div>
                ) : (
                    <div className="m-quest ready">
                        <span className="m-quest-main"><span className="m-quest-title">🏆 Все задачи выполнены</span></span>
                    </div>
                )}

                {research && TECH_BY_ID[research.id] && (
                    <div className="m-research">
                        <span>{TECH_BY_ID[research.id].icon} {TECH_BY_ID[research.id].name}</span>
                        <div className="m-mini res">
                            <i className="r" style={{ width: Math.min(100, ((now - research.startedAt) / research.ms) * 100) + '%' }} />
                        </div>
                        <b>{Math.max(0, Math.ceil((research.startedAt + research.ms - now) / 1000))}с</b>
                    </div>
                )}

                {towerCount > 0 && (
                    <div className="m-research" style={{ borderColor: ammoStock > 0 ? '#4fd1c5' : '#ff8a8a' }}>
                        <span style={{ color: ammoStock > 0 ? '#9ff5ec' : '#ff8a8a' }}>🗼 Башен {towerCount}</span>
                        <b style={{ color: ammoStock > 0 ? '#7ef0b2' : '#ff8a8a' }}>🎯 {ammoStock}</b>
                    </div>
                )}
            </div>

            <div className="m-dock">
                {tab === 'build' && (
                    <div className="m-sheet">
                        <div className="m-cats">
                            {CATS.map((c) => {
                                const count = c.id === 'flow'
                                    ? Object.keys(belts).length + Object.keys(splitters).length
                                    : c.id === 'robots'
                                        ? robots.length
                                        : buildings.filter((b) => BUILDING_CATEGORY_MAP[b.type] === c.id).length;
                                return (
                                    <button
                                        key={c.id}
                                        className={'m-cat' + (cat === c.id ? ' on' : '')}
                                        style={cat === c.id ? { borderColor: c.color, color: c.color } : undefined}
                                        onClick={() => { unlockAudio(); setCat(c.id); sfx.rotate(); }}
                                    >
                                        <span>{c.icon}</span>
                                        <i>{c.name}</i>
                                        {count > 0 && <em>{count}</em>}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="m-sheet-tools">
                            {(cat === 'flow' || cat === 'production' || cat === 'extract') && (
                                <button className="m-tool" onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>
                                    {DIR_ARROW[beltDir]} Поворот
                                </button>
                            )}
                            <button
                                className={'m-tool danger' + (tool?.kind === 'demolish' ? ' on' : '')}
                                onClick={() => pickFlow('demolish')}
                            >
                                🗑 Снос
                            </button>
                            <span className="m-sheet-hint">
                                {tool ? 'Тапни по карте, чтобы поставить' : 'Выбери объект — панель закроется'}
                            </span>
                            <button className="m-tool close" onClick={closeSheet}>✕</button>
                        </div>

                        <div className="m-grid">
                            {cat === 'flow' && (
                                <>
                                    <button
                                        className={'m-card' + (tool?.kind === 'belt' ? ' on' : '')}
                                        disabled={level < BELT.unlockLevel || money < BELT.price}
                                        onClick={() => pickFlow('belt')}
                                    >
                                        <span className="m-card-ico">🔗</span>
                                        <span className="m-card-name">Лента</span>
                                        <span className="m-card-meta">{level < BELT.unlockLevel ? 'ур. ' + BELT.unlockLevel : BELT.price + '💰 · ' + DIR_ARROW[beltDir]}</span>
                                    </button>
                                    <button
                                        className={'m-card' + (tool?.kind === 'splitter' ? ' on' : '')}
                                        disabled={level < SPLITTER.unlockLevel || money < SPLITTER.price}
                                        onClick={() => pickFlow('splitter')}
                                    >
                                        <span className="m-card-ico">🔀</span>
                                        <span className="m-card-name">Тройник</span>
                                        <span className="m-card-meta">{level < SPLITTER.unlockLevel ? 'ур. ' + SPLITTER.unlockLevel : SPLITTER.price + '💰'}</span>
                                    </button>
                                    <div className="m-note">
                                        Лента забирает груз <b>со спины</b> и везёт вперёд. Проложи её от цеха к 📡 — начнётся экспорт.
                                        Клик по готовой ленте открывает фильтр.
                                    </div>
                                </>
                            )}

                            {cat === 'robots' && (['breaker', 'hauler'] as RobotKind[]).map((k) => {
                                const cfg = ROBOTS[k];
                                const count = robots.filter((r) => r.kind === k).length;
                                const max = count >= cfg.max + bon.robotMax;
                                const price = robotPrice(k, count);
                                return (
                                    <button
                                        key={k}
                                        className="m-card"
                                        disabled={max || money < price}
                                        onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}
                                    >
                                        <span className="m-card-ico">{cfg.badge}</span>
                                        <span className="m-card-name">{cfg.name} {count > 0 ? '×' + count : ''}</span>
                                        <span className="m-card-meta">{max ? 'МАКС' : price + '💰'}</span>
                                    </button>
                                );
                            })}

                            {cat !== 'flow' && cat !== 'robots' && buildList.map((t) => {
                                const cfg = BUILDINGS[t];
                                const r = RECIPES[t];
                                const needTech = buildingTech(t);
                                const techLocked = !!needTech && !techs.includes(needTech);
                                const lvlLocked = !!cfg.unlockLevel && level < cfg.unlockLevel;
                                const locked = techLocked || lvlLocked;
                                const price = Math.round(cfg.price * (1 - bon.buildDiscount));
                                const active = tool?.kind === 'build' && tool.type === t;
                                const count = buildings.filter((b) => b.type === t).length;
                                const ec = extraCost(t);
                                const have = (it: ItemType) => countItem(it);
                                const shortMat =
                                    have('frame') < ec.frame || have('glue') < ec.glue || have('tools') < ec.tools;
                                const meta = locked
                                    ? techLocked && needTech ? '🔬 ' + TECH_BY_ID[needTech].name : 'ур. ' + cfg.unlockLevel
                                    : isStorage(t)
                                        ? slotCount(t) + '×' + bon.slotCap + ' · ⚡' + storageEnergy(t)
                                        : price + '💰' + (ec.frame ? ' · ' + ec.frame + '🔲' : '') + (ec.glue ? ' ' + ec.glue + '🩹' : '') + (ec.tools ? ' ' + ec.tools + '🛠️' : '');
                                return (
                                    <button
                                        key={t}
                                        className={'m-card' + (active ? ' on' : '') + (locked ? ' locked' : '')}
                                        disabled={locked || (!active && (money < price || shortMat))}
                                        title={r ? recipeText(r) : cfg.name}
                                        onClick={() => {
                                            if (techLocked) { openModal(() => setTechOpen(true)); return; }
                                            pick(t);
                                        }}
                                    >
                                        <span className="m-card-ico">{locked ? '🔒' : cfg.icon}</span>
                                        <span className="m-card-name">{cfg.name}{count > 0 ? ' ×' + count : ''}</span>
                                        <span className="m-card-meta" style={!locked && shortMat ? { color: '#ff8a8a' } : undefined}>{meta}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {tab === 'quests' && (
                    <div className="m-sheet">
                        <div className="m-sheet-tools">
                            <span className="m-sheet-hint">Задачи ведут от первой кирки до Мегапроекта</span>
                            <button className="m-tool close" onClick={closeSheet}>✕</button>
                        </div>
                        <div className="m-list">
                            {QUESTS.map((q, i) => {
                                const done = i < questIndex;
                                const current = i === questIndex;
                                const cur = current
                                    ? Math.min(q.target, questProgress(q, { stats, buildings, belts, robots, level, money, islandRadius, techs }, now))
                                    : done ? q.target : 0;
                                return (
                                    <div key={q.id} className={'m-row' + (done ? ' done' : current ? ' cur' : ' lock')}>
                                        <span className="m-row-ico">{done ? '✅' : current ? '▶' : '🔒'}</span>
                                        <div className="m-row-body">
                                            <div className="m-row-title">{i + 1}. {q.title}</div>
                                            <div className="m-row-sub">{q.hint}</div>
                                            {current && (
                                                <div className="m-mini quest"><i className="q" style={{ width: (cur / q.target) * 100 + '%' }} /></div>
                                            )}
                                        </div>
                                        <div className="m-row-right">
                                            {current ? (
                                                <>
                                                    <b>{cur}/{q.target}</b>
                                                    <button
                                                        className="m-mini-btn"
                                                        disabled={cur < q.target}
                                                        onClick={() => { unlockAudio(); if (claimQuest()) sfx.quest(); else sfx.error(); }}
                                                    >
                                                        🎁 {q.money}
                                                    </button>
                                                </>
                                            ) : (
                                                <b>{done ? 'готово' : q.money + '💰'}</b>
                                            )}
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
                            <span className="m-sheet-hint">Остров, аккаунт и настройки</span>
                            <button className="m-tool close" onClick={closeSheet}>✕</button>
                        </div>
                        <div className="m-list">
                            <div className="m-row">
                                <span className="m-row-ico">🗺</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Территория · радиус {islandRadius}/{MAX_RADIUS}</div>
                                    <div className="m-row-sub">Больше земли — больше узлов и места под цеха</div>
                                </div>
                                <div className="m-row-right">
                                    <button
                                        className="m-mini-btn"
                                        disabled={!canGrow || money < growCost}
                                        onClick={() => { unlockAudio(); if (expandIsland()) sfx.level(); else sfx.error(); }}
                                    >
                                        {canGrow ? '+6 · ' + fmt(growCost) + '💰' : 'МАКС'}
                                    </button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">🏭</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Фабрика</div>
                                    <div className="m-row-sub">
                                        зданий {buildings.length} · лент {Object.keys(belts).length} · роботов {robots.length} · технологий {techs.length}/{TECHS.length}
                                    </div>
                                </div>
                                <div className="m-row-right"><b>×{bon.prod.toFixed(2)}</b></div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">🎯</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Боезапас башен</div>
                                    <div className="m-row-sub">
                                        {towerCount > 0
                                            ? 'Башен ' + towerCount + ' · расход 1 🎯 за выстрел'
                                            : 'Башни не построены. Арсенал: сталь + уголь → 8 🎯'}
                                    </div>
                                </div>
                                <div className="m-row-right">
                                    <b style={{ color: ammoStock > 0 ? '#7ef0b2' : '#ff8a8a' }}>{ammoStock} 🎯</b>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">📋</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Журнал версий · v{APP_VERSION}</div>
                                    <div className="m-row-sub">Что нового и какие изменения были внесены</div>
                                </div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn" onClick={() => { unlockAudio(); setTab(null); setChangelogOpen(true); sfx.open(); }}>
                                        Открыть
                                    </button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">{user ? '☁️' : '🔐'}</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">{user ? (user.email ?? 'Аккаунт') : 'Вход в аккаунт'}</div>
                                    <div className="m-row-sub">
                                        {user
                                            ? cloudMsg || (cloudSync ? 'Автосохранение включено' : 'Автосохранение выключено')
                                            : 'Облачные сохранения и вход через Google'}
                                    </div>
                                </div>
                                <div className="m-row-right">
                                    {user ? (
                                        <label className="m-switch">
                                            <input type="checkbox" checked={cloudSync} onChange={(e) => setCloudSync(e.target.checked)} />
                                            <span />
                                        </label>
                                    ) : (
                                        <button className="m-mini-btn" onClick={() => { unlockAudio(); setAuthOpen(true); }}>Войти</button>
                                    )}
                                </div>
                            </div>

                            {user && (
                                <div className="m-row">
                                    <span className="m-row-ico">💾</span>
                                    <div className="m-row-body">
                                        <div className="m-row-title">Облачный сейв</div>
                                        <div className="m-row-sub">Сохранить сейчас или загрузить последнее</div>
                                    </div>
                                    <div className="m-row-right">
                                        <button className="m-mini-btn" disabled={cloudBusy} onClick={() => { unlockAudio(); void cloudSave(user.uid); }}>
                                            {cloudBusy ? '⏳' : '⬆'}
                                        </button>
                                        <button className="m-mini-btn" disabled={cloudBusy} onClick={() => { unlockAudio(); void cloudLoad(user.uid); }}>⬇</button>
                                    </div>
                                </div>
                            )}

                            <div className="m-row">
                                <span className="m-row-ico">🛒</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Магазин</div>
                                    <div className="m-row-sub">Бусты, удобство и косметика</div>
                                </div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn" onClick={() => { unlockAudio(); setTab(null); setShopOpen(true); sfx.open(); }}>Открыть</button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">⏩</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Скорость игры</div>
                                    <div className="m-row-sub">Ускоряет производство и роботов</div>
                                </div>
                                <div className="m-row-right">
                                    <button className="m-mini-btn" onClick={() => { unlockAudio(); toggleSpeed(); }}>{speed}×</button>
                                </div>
                            </div>

                            <div className="m-row">
                                <span className="m-row-ico">{muted ? '🔇' : '🔊'}</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Звук</div>
                                    <div className="m-row-sub">Эффекты добычи, стройки и рынка</div>
                                </div>
                                <div className="m-row-right">
                                    <label className="m-switch">
                                        <input type="checkbox" checked={!muted} onChange={() => { unlockAudio(); toggleMute(); }} />
                                        <span />
                                    </label>
                                </div>
                            </div>

                            {user && (
                                <div className="m-row">
                                    <span className="m-row-ico">🚪</span>
                                    <div className="m-row-body">
                                        <div className="m-row-title">Выйти из аккаунта</div>
                                        <div className="m-row-sub">Прогресс останется в облаке</div>
                                    </div>
                                    <div className="m-row-right">
                                        <button className="m-mini-btn" onClick={() => { unlockAudio(); void logout(); }}>Выйти</button>
                                    </div>
                                </div>
                            )}

                            <div className="m-row">
                                <span className="m-row-ico">↺</span>
                                <div className="m-row-body">
                                    <div className="m-row-title">Новая игра</div>
                                    <div className="m-row-sub">Сбросит весь текущий остров</div>
                                </div>
                                <div className="m-row-right">
                                    <button
                                        className="m-mini-btn danger"
                                        onClick={() => { unlockAudio(); if (window.confirm('Сбросить весь прогресс и начать заново?')) reset(); }}
                                    >
                                        Сброс
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="m-mode">
                    <button className={'m-seg' + (mode === 'move' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('move'); sfx.rotate(); }}>
                        🖱️ Движение
                    </button>
                    <button className={'m-seg break' + (mode === 'break' ? ' on' : '')} onClick={() => { unlockAudio(); setMode('break'); sfx.rotate(); }}>
                        ⛏️ Добыча
                    </button>
                    {toolLabel && (
                        <div className="m-placing">
                            <span>{toolLabel}</span>
                            {(tool?.kind === 'belt' || tool?.kind === 'splitter') && (
                                <button onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>{DIR_ARROW[beltDir]}</button>
                            )}
                            <button className="x" onClick={() => { unlockAudio(); setTool(null); sfx.error(); }}>✕</button>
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