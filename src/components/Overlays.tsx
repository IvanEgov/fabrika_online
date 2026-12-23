import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { QUESTS } from '../game/config';
import { questProgress } from '../game/economy';
import { totalSpent } from '../game/skills';
import { TECHS } from '../game/techs';
import { unlockAudio, sfx } from '../game/sound';

export function QuestCard() {
    const questIndex = useGameStore((s) => s.questIndex);
    const stats = useGameStore((s) => s.stats);
    const buildings = useGameStore((s) => s.buildings);
    const belts = useGameStore((s) => s.belts);
    const robots = useGameStore((s) => s.robots);
    const level = useGameStore((s) => s.level);
    const money = useGameStore((s) => s.money);
    const islandRadius = useGameStore((s) => s.islandRadius);
    const techs = useGameStore((s) => s.techs);
    const claimQuest = useGameStore((s) => s.claimQuest);
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 700);
        return () => clearInterval(id);
    }, []);

    if (questIndex >= QUESTS.length) {
        return (
            <div className="quest-card won">
                <span className="quest-trophy">🏆</span>
                <div>
                    <div className="quest-title">ПОБЕДА</div>
                    <div className="quest-sub">Свободная игра — расширяй империю</div>
                </div>
            </div>
        );
    }

    const q = QUESTS[questIndex];
    const cur = Math.min(q.target, questProgress(q, { stats, buildings, belts, robots, level, money, islandRadius, techs }, now));
    const done = cur >= q.target;

    return (
        <div className={'quest-card' + (done ? ' ready' : '')}>
            <div className="quest-head">
                <span className="quest-step">ЗАДАЧА {questIndex + 1}/{QUESTS.length}</span>
                <span className="quest-reward">🎁 {q.money > 0 ? '+' + q.money + '💰 ' : ''}{q.xp > 0 ? '+' + q.xp + 'XP' : ''}</span>
            </div>
            <div className="quest-title">{q.title}</div>
            <div className="quest-sub">{q.hint}</div>
            <div className="bar"><div className="bar-fill quest" style={{ width: (cur / q.target) * 100 + '%' }} /></div>
            <div className="quest-foot">
                <span className="quest-progress">{cur}/{q.target}</span>
                <button className="quest-claim" disabled={!done}
                    onClick={() => { unlockAudio(); if (claimQuest()) sfx.quest(); else sfx.error(); }}>
                    {done ? 'Забрать!' : 'В процессе…'}
                </button>
            </div>
        </div>
    );
}

export function WelcomeCard() {
    const seen = useGameStore((s) => s.tutorialSeen);
    const dismiss = useGameStore((s) => s.dismissTutorial);
    if (seen) return null;
    return (
        <div className="modal-scrim welcome-scrim" onClick={() => { unlockAudio(); dismiss(); }}>
            <div className="welcome-card" onClick={(e) => e.stopPropagation()}>
                <div className="welcome-header">
                    <div className="welcome-title">🏭 FABRIKA <span>ONLINE</span></div>
                    <div className="welcome-sub">Ломай. Храни. Автоматизируй. Изобретай.</div>
                </div>
                <div className="welcome-scroll">
                    <div className="welcome-lines">
                        <div>🖱️ <b>Движение</b> — ЛКМ по земле · персонаж смотрит за мышкой</div>
                        <div>⛏️ <b>Разрушение</b> — ПКМ по узлу (или E): ресурс <b>высыпается</b> на землю</div>
                        <div>📦 <b>Склады</b>: 🧰 1 ячейка · 📦 4 · 🏬 9 — по <b>100 шт</b>, тип ячейки назначается</div>
                        <div>🔗 <b>Ленты и 🔀 тройники</b> (ур.2) — тяни мышкой, <b>F</b> поворот, клик — фильтр</div>
                        <div>🔬 <b>Дерево исследований</b> — технологии стоят монет <b>и материалов</b>: построй цепочку, довези товар</div>
                        <div>🎓 Навыки за уровни · 🗺 расширение острова · 🏆 финал — Мегапроект</div>
                        <div>☁️ <b>Облачные сохранения</b> — прогресс синхронизируется между устройствами</div>
                        <div>📱 <b>Мобильная версия</b> — играй на телефоне с удобным интерфейсом</div>
                    </div>
                </div>
                <div className="welcome-footer">
                    <button className="welcome-go" onClick={() => { unlockAudio(); sfx.open(); dismiss(); }}>Вперёд!</button>
                    <div className="welcome-hint">Или тапни в любое место, чтобы закрыть</div>
                </div>
            </div>
        </div>
    );
}

const CONFETTI = ['#ffd700', '#63b3ed', '#7ef0b2', '#ff8a8a', '#f6ad55', '#ff5ea8'];

export function VictoryModal() {
    const questIndex = useGameStore((s) => s.questIndex);
    const seen = useGameStore((s) => s.victorySeen);
    const setSeen = useGameStore((s) => s.setVictorySeen);
    const stats = useGameStore((s) => s.stats);
    const money = useGameStore((s) => s.money);
    const level = useGameStore((s) => s.level);
    const skills = useGameStore((s) => s.skills);
    const techs = useGameStore((s) => s.techs);
    const islandRadius = useGameStore((s) => s.islandRadius);
    const reset = useGameStore((s) => s.reset);
    const open = questIndex >= QUESTS.length && !seen;

    useEffect(() => { if (open) sfx.victory(); }, [open]);
    if (!open) return null;

    const ms = Date.now() - stats.startedAt;
    const m = Math.floor(ms / 60000);
    const h = Math.floor(m / 60);
    const time = h > 0 ? h + 'ч ' + (m % 60) + 'м' : m + 'м ' + Math.floor((ms % 60000) / 1000) + 'с';
    const produced = Object.values(stats.produced).reduce((a, b) => a + b, 0);

    return (
        <div className="modal-scrim victory">
            <div className="victory-card">
                <div className="victory-confetti">
                    {Array.from({ length: 16 }).map((_, i) => (
                        <span key={i} className="confetti-bit" style={{ left: (i * 6.2) + '%', background: CONFETTI[i % CONFETTI.length], animationDelay: (i * 0.13) + 's' }} />
                    ))}
                </div>
                <div className="victory-cup">🏆</div>
                <div className="victory-title">МЕГАПРОЕКТ ЗАВЕРШЁН</div>
                <div className="victory-sub">Все технологии изучены. Фабрика работает без тебя.</div>
                <div className="victory-stats">
                    <div><b>{money.toLocaleString('ru-RU')}</b><span>💰 капитал</span></div>
                    <div><b>{level}</b><span>⭐ уровень</span></div>
                    <div><b>{techs.length}/{TECHS.length}</b><span>🔬 технологий</span></div>
                    <div><b>{islandRadius}</b><span>🗺 радиус</span></div>
                    <div><b>{totalSpent(skills)}</b><span>🎓 навыков</span></div>
                    <div><b>{produced}</b><span>🏭 произведено</span></div>
                    <div><b>{stats.exported}</b><span>📡 по ленте</span></div>
                    <div><b>{stats.broken}</b><span>💥 разрушено</span></div>
                    <div><b>{time}</b><span>⏱️ время</span></div>
                </div>
                <div className="victory-actions">
                    <button className="welcome-go" onClick={() => { unlockAudio(); setSeen(); }}>Продолжить игру</button>
                    <button className="ctl danger" onClick={() => { unlockAudio(); reset(); }}>↺ Новая игра</button>
                </div>
            </div>
        </div>
    );
}