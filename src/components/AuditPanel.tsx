import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUIStore } from '../state/uiStore';
import { runAudit, GROUP_META, SEVERITY_META } from '../game/audit';
import type { AuditGroup, AuditReport, Severity } from '../game/audit';
import { ITEMS, APP_VERSION } from '../game/config';
import { BUILDINGS } from '../game/config';
import { sanitizeStore, lastSanitizeReport } from '../state/sanitize';
import { unlockAudio, sfx } from '../game/sound';
import './AuditPanel.css';

type View = 'findings' | 'chains';
const GROUPS: AuditGroup[] = ['chains', 'margin', 'reach', 'tech', 'coverage', 'save'];
const SEVERITIES: Severity[] = ['error', 'warn', 'info', 'ok'];

export function AuditPanel() {
    const open = useUIStore((s) => s.auditOpen);
    const setOpen = useUIStore((s) => s.setAuditOpen);

    const [report, setReport] = useState<AuditReport | null>(null);
    const [view, setView] = useState<View>('findings');
    const [sev, setSev] = useState<Record<Severity, boolean>>({ error: true, warn: true, info: true, ok: true });
    const [group, setGroup] = useState<AuditGroup | 'all'>('all');
    const [query, setQuery] = useState('');
    const [busy, setBusy] = useState(false);

    const recompute = useCallback((clean: boolean) => {
        setBusy(true);
        const save = clean ? sanitizeStore() : lastSanitizeReport();
        setReport(runAudit(save.ranAt ? save : undefined));
        setBusy(false);
    }, []);

    useEffect(() => {
        if (!open) return;
        recompute(false);
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen, recompute]);

    const findings = useMemo(() => {
        if (!report) return [];
        const q = query.trim().toLowerCase();
        return report.findings.filter((f) => {
            if (!sev[f.severity]) return false;
            if (group !== 'all' && f.group !== group) return false;
            if (q && !(f.title + ' ' + f.detail).toLowerCase().includes(q)) return false;
            return true;
        });
    }, [report, sev, group, query]);

    const chains = useMemo(() => {
        if (!report) return [];
        const q = query.trim().toLowerCase();
        return report.chains.filter((c) => {
            if (!q) return true;
            return (ITEMS[c.item].name + ' ' + c.item).toLowerCase().includes(q);
        });
    }, [report, query]);

    const badgeColor = report
        ? report.counts.error > 0 ? '#ff5a5a' : report.counts.warn > 0 ? '#f6ad55' : '#7ef0b2'
        : '#4fd1c5';

    if (!open) {
        return (
            <button className="audit-fab" title="Аудит цепочек, экономики и науки"
                onClick={() => { unlockAudio(); setOpen(true); sfx.open(); }}>
                <span className="dot" style={{ background: badgeColor }} />
                🧪 АУДИТ
            </button>
        );
    }

    return (
        <div className="modal-scrim audit-scrim" onClick={() => setOpen(false)}>
            <div className="audit-modal" onClick={(e) => e.stopPropagation()}>
                <div className="audit-head">
                    <div>
                        <div className="audit-title">🧪 АУДИТ ЭКОНОМИКИ И НАУКИ</div>
                        <div className="audit-sub">
                            Проверка живых данных v{APP_VERSION}: производители и потребители каждого товара, себестоимость и маржа,
                            достижимость от стартовых ресурсов, замки построек, целостность дерева технологий и чистота сейва.
                        </div>
                    </div>
                    <div className="audit-head-actions">
                        <button className="ctl" disabled={busy} onClick={() => { unlockAudio(); recompute(false); sfx.rotate(); }}>↻ Пересчитать</button>
                        <button className="ctl" disabled={busy} onClick={() => { unlockAudio(); recompute(true); sfx.quest(); }}>🧹 Почистить сейв</button>
                        <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                    </div>
                </div>

                {report && (
                    <>
                        <div className="audit-tiles">
                            <div className="audit-tile" style={{ borderColor: 'rgba(255,90,90,0.5)' }}>
                                <b style={{ color: SEVERITY_META.error.color }}>{report.counts.error}</b><span>Ошибок</span>
                            </div>
                            <div className="audit-tile" style={{ borderColor: 'rgba(246,173,85,0.5)' }}>
                                <b style={{ color: SEVERITY_META.warn.color }}>{report.counts.warn}</b><span>Внимание</span>
                            </div>
                            <div className="audit-tile">
                                <b style={{ color: '#4fd1c5' }}>{report.reachableItems.length}/{report.totals.items}</b><span>Товаров достижимо</span>
                            </div>
                            <div className="audit-tile">
                                <b style={{ color: '#b794f4' }}>{report.totals.techs - report.lockedTechs.length}/{report.totals.techs}</b><span>Технологий открыто</span>
                            </div>
                        </div>

                        <div className="audit-tabs">
                            <button className={'audit-tab' + (view === 'findings' ? ' on' : '')}
                                onClick={() => { unlockAudio(); setView('findings'); sfx.rotate(); }}>
                                📋 Находки · {report.findings.length}
                            </button>
                            <button className={'audit-tab' + (view === 'chains' ? ' on' : '')}
                                onClick={() => { unlockAudio(); setView('chains'); sfx.rotate(); }}>
                                🔗 Цепочки · {report.chains.length}
                            </button>
                            <span className="audit-find-group" style={{ marginLeft: 'auto', alignSelf: 'center' }}>
                                {report.totals.buildings} зданий · {report.totals.recipes} рецептов · {report.totals.skills} навыков
                            </span>
                        </div>

                        <div className="audit-filters">
                            {view === 'findings' && SEVERITIES.map((s) => {
                                const m = SEVERITY_META[s];
                                const on = sev[s];
                                const n = report.findings.filter((f) => f.severity === s).length;
                                return (
                                    <button key={s} className={'audit-chip' + (on ? '' : ' off')}
                                        style={{ color: m.color, borderColor: m.color }}
                                        onClick={() => { unlockAudio(); setSev((p) => ({ ...p, [s]: !p[s] })); sfx.rotate(); }}>
                                        {m.icon} {m.name} · {n}
                                    </button>
                                );
                            })}
                            {view === 'findings' && (
                                <>
                                    <button className={'audit-chip' + (group === 'all' ? '' : ' off')}
                                        style={{ color: '#4fd1c5', borderColor: '#4fd1c5' }}
                                        onClick={() => { unlockAudio(); setGroup('all'); sfx.rotate(); }}>◉ Все разделы</button>
                                    {GROUPS.map((g) => (
                                        <button key={g} className={'audit-chip' + (group === g ? '' : ' off')}
                                            style={{ color: '#9fb0c6', borderColor: '#35455f' }}
                                            onClick={() => { unlockAudio(); setGroup(group === g ? 'all' : g); sfx.rotate(); }}>
                                            {GROUP_META[g].icon} {GROUP_META[g].name}
                                        </button>
                                    ))}
                                </>
                            )}
                            <input
                                className="audit-search"
                                placeholder={view === 'chains' ? 'Поиск товара…' : 'Поиск по находкам…'}
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                            />
                        </div>

                        <div className="audit-body">
                            {view === 'findings' && findings.length === 0 && (
                                <div className="audit-empty">Ничего не найдено под текущие фильтры</div>
                            )}
                            {view === 'findings' && findings.map((f) => {
                                const m = SEVERITY_META[f.severity];
                                return (
                                    <div key={f.id} className="audit-find" style={{ borderLeftColor: m.color }}>
                                        <div className="audit-find-head">
                                            <span style={{ color: m.color, fontSize: 14 }}>{m.icon}</span>
                                            <span className="audit-find-title">{f.title}</span>
                                            <span className="audit-find-group">{GROUP_META[f.group].icon} {GROUP_META[f.group].name}</span>
                                        </div>
                                        <div className="audit-find-detail">{f.detail}</div>
                                    </div>
                                );
                            })}

                            {view === 'chains' && chains.length === 0 && (
                                <div className="audit-empty">Товар не найден</div>
                            )}
                            {view === 'chains' && (
                                <div className="audit-table">
                                    {chains.map((c) => {
                                        const bad = !c.reachable || (Number.isFinite(c.margin) && c.margin < 0);
                                        const thin = !bad && Number.isFinite(c.marginPct) && c.marginPct < 15 && c.producers.length > 0;
                                        const mColor = !Number.isFinite(c.margin) ? '#5a6b82' : c.margin < 0 ? '#ff5a5a' : c.marginPct < 15 ? '#f6ad55' : '#7ef0b2';
                                        return (
                                            <div key={c.item} className={'audit-row' + (bad ? ' bad' : thin ? ' thin' : '')}>
                                                <div className="audit-item">
                                                    <span className="audit-item-ico">{ITEMS[c.item].icon}</span>
                                                    <div>
                                                        <div className="audit-item-name">{ITEMS[c.item].name}</div>
                                                        <div className="audit-item-tag">
                                                            {c.reachable ? 'достижим' : 'недостижим'} · закуп {c.buy}💰
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="audit-col">
                                                    <b>Производят:</b>{' '}
                                                    {c.producers.length
                                                        ? c.producers.map((p) => BUILDINGS[p].icon + ' ' + BUILDINGS[p].name).join(', ')
                                                        : c.fromNodes ? 'узлы на карте' : (ITEMS[c.item].name === 'Удобрение' ? 'Компостная' : '—')}
                                                    {c.fromNodes && c.producers.length > 0 ? ' + узлы' : ''}
                                                </div>
                                                <div className="audit-col">
                                                    <b>Потребляют:</b>{' '}
                                                    {c.consumers.length
                                                        ? c.consumers.slice(0, 4).join(', ') + (c.consumers.length > 4 ? ' +' + (c.consumers.length - 4) : '')
                                                        : <span className="none">никто — тупик</span>}
                                                </div>
                                                <div className="audit-nums">
                                                    <div className="sell">{c.sell}💰</div>
                                                    <div className="cost">себест. {Number.isFinite(c.craftCost) ? c.craftCost.toFixed(1) : '—'}</div>
                                                    <div className="m" style={{ color: mColor }}>
                                                        {Number.isFinite(c.margin) ? (c.margin >= 0 ? '+' : '') + c.margin.toFixed(1) : '—'}
                                                        {Number.isFinite(c.marginPct) ? ' · ' + c.marginPct.toFixed(0) + '%' : ''}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="audit-foot">
                            Себестоимость считается рекурсивно от закупочной цены сырья (спред ×{2}). ESC или клик вне окна — закрыть.
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}