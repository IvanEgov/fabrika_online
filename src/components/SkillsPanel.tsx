import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import { SKILL_META, SKILL_MAX, RESPEC_COST } from '../game/config';
import { skillValue, skillNext, totalSpent } from '../game/skills';
import { unlockAudio, sfx } from '../game/sound';
import type { SkillKey } from '../game/types';

const ORDER: SkillKey[] = ['power', 'speed', 'logistics', 'trade'];

function hex(color: number): string {
    return '#' + color.toString(16).padStart(6, '0');
}

export function SkillsPanel() {
    const open = useGameStore((s) => s.skillsOpen);
    const setOpen = useGameStore((s) => s.setSkillsOpen);
    const skills = useGameStore((s) => s.skills);
    const points = useGameStore((s) => s.skillPoints);
    const level = useGameStore((s) => s.level);
    const money = useGameStore((s) => s.money);
    const spend = useGameStore((s) => s.spendSkill);
    const respec = useGameStore((s) => s.respecSkills);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    if (!open) return null;
    const spent = totalSpent(skills);

    return (
        <div className="modal-scrim" onClick={() => setOpen(false)}>
            <div className="skills-modal" onClick={(e) => e.stopPropagation()}>
                <div className="inside-head">
                    <div>
                        <div className="inside-title">🎓 Навыки мастера</div>
                        <div className="inside-sub">Уровень {level} · вложено {spent} · каждое повышение уровня даёт +1 очко</div>
                    </div>
                    <div className="skills-head-right">
                        <span className={'points-badge' + (points > 0 ? ' has' : '')}>{points} очк.</span>
                        <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                    </div>
                </div>

                <div className="skill-list">
                    {ORDER.map((k) => {
                        const meta = SKILL_META[k];
                        const val = skills[k];
                        const maxed = val >= SKILL_MAX;
                        const col = hex(meta.color);
                        return (
                            <div key={k} className={'skill-card' + (val > 0 ? ' on' : '')} style={{ borderColor: val > 0 ? col : undefined }}>
                                <div className="skill-icon" style={{ background: col + '22', borderColor: col, color: col }}>{meta.icon}</div>
                                <div className="skill-body">
                                    <div className="skill-name">{meta.name} <span className="skill-lvl">{val}/{SKILL_MAX}</span></div>
                                    <div className="skill-desc">{meta.desc}</div>
                                    <div className="skill-dots">
                                        {Array.from({ length: SKILL_MAX }, (_, i) => (
                                            <span key={i} className={'dot' + (i < val ? ' fill' : '')} style={i < val ? { background: col, boxShadow: '0 0 6px ' + col } : undefined} />
                                        ))}
                                    </div>
                                    <div className="skill-effect">
                                        Сейчас: <b style={{ color: col }}>{skillValue(k, skills)}</b>
                                        {!maxed && <> → <span className="skill-next">{skillNext(k, skills)}</span></>}
                                    </div>
                                </div>
                                <button
                                    className="skill-add"
                                    disabled={points <= 0 || maxed}
                                    style={points > 0 && !maxed ? { background: 'linear-gradient(135deg, ' + col + ', #ffffff33)', borderColor: col } : undefined}
                                    title={maxed ? 'Максимум' : points <= 0 ? 'Нет свободных очков' : 'Вложить очко'}
                                    onClick={() => { unlockAudio(); if (spend(k)) sfx.quest(); else sfx.error(); }}
                                >
                                    {maxed ? 'MAX' : '+'}
                                </button>
                            </div>
                        );
                    })}
                </div>

                <div className="skills-foot">
                    <button
                        className="trade-btn"
                        disabled={spent === 0 || money < RESPEC_COST}
                        onClick={() => { unlockAudio(); if (respec()) sfx.buy(); else sfx.error(); }}
                    >
                        ↺ Сбросить навыки · {RESPEC_COST} 💰
                    </button>
                    <span className="flow-hint">Очки копятся за уровни: добыча, производство, торговля и задачи дают опыт.</span>
                </div>
            </div>
        </div>
    );
}