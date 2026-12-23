import { useEffect, useMemo, useState } from 'react';
import { useUIStore } from '../state/uiStore';
import { CHANGELOG, KIND_META } from '../game/changelog';
import type { ChangeKind } from '../game/changelog';
import { APP_VERSION } from '../game/config';
import { unlockAudio, sfx } from '../game/sound';
import './ChangelogPanel.css';

const FILTERS: (ChangeKind | 'all')[] = ['all', 'feat', 'fix', 'balance', 'ui'];

export function ChangelogPanel() {
    const open = useUIStore((s) => s.changelogOpen);
    const setOpen = useUIStore((s) => s.setChangelogOpen);
    const [filter, setFilter] = useState<ChangeKind | 'all'>('all');

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    const versions = useMemo(() => {
        if (filter === 'all') return CHANGELOG;
        return CHANGELOG
            .map((v) => ({ ...v, changes: v.changes.filter((c) => c.kind === filter) }))
            .filter((v) => v.changes.length > 0);
    }, [filter]);

    const total = CHANGELOG.reduce((a, v) => a + v.changes.length, 0);

    if (!open) {
        return (
            <button
                className="ver-fab"
                title="Журнал версий и изменений"
                onClick={() => { unlockAudio(); setOpen(true); sfx.open(); }}
            >
                📋 v{APP_VERSION}
            </button>
        );
    }

    return (
        <div className="modal-scrim cl-scrim" onClick={() => setOpen(false)}>
            <div className="cl-modal" onClick={(e) => e.stopPropagation()}>
                <div className="cl-head">
                    <div>
                        <div className="cl-title">
                            📋 ЖУРНАЛ ВЕРСИЙ
                            <span className="cl-current">текущая {APP_VERSION}</span>
                        </div>
                        <div className="cl-sub">
                            {CHANGELOG.length} версий · {total} записей об изменениях · от первого релиза до топливной энергетики
                        </div>
                    </div>
                    <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                </div>

                <div className="cl-filters">
                    {FILTERS.map((f) => {
                        const on = filter === f;
                        const meta = f === 'all' ? null : KIND_META[f];
                        const count = f === 'all' ? total : CHANGELOG.reduce((a, v) => a + v.changes.filter((c) => c.kind === f).length, 0);
                        return (
                            <button
                                key={f}
                                className={'cl-filter' + (on ? ' on' : '')}
                                style={on
                                    ? { background: meta ? meta.color : '#b794f4', borderColor: meta ? meta.color : '#b794f4' }
                                    : meta ? { color: meta.color, borderColor: meta.color + '66' } : undefined}
                                onClick={() => { unlockAudio(); setFilter(f); sfx.rotate(); }}
                            >
                                {meta ? meta.icon + ' ' + meta.label : '◉ Всё'} · {count}
                            </button>
                        );
                    })}
                </div>

                <div className="cl-list">
                    {versions.length === 0 && <div className="cl-empty">В этой категории пока нет записей</div>}
                    {versions.map((v, i) => (
                        <div key={v.version} className={'cl-ver' + (i === 0 && v.version === APP_VERSION ? ' latest' : '')}>
                            <div className="cl-ver-head">
                                <span className="cl-badge">v{v.version}</span>
                                <span className="cl-ver-title">{v.title}</span>
                                <span className="cl-date">{v.date}</span>
                            </div>
                            <div className="cl-summary">{v.summary}</div>
                            <ul className="cl-items">
                                {v.changes.map((c, j) => {
                                    const m = KIND_META[c.kind];
                                    return (
                                        <li key={j} className="cl-item">
                                            <span
                                                className="cl-tag"
                                                style={{ color: m.color, borderColor: m.color + '80', background: m.color + '1f' }}
                                            >
                                                {m.icon} {m.label}
                                            </span>
                                            <span>{c.text}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                </div>

                <div className="cl-foot">ESC или клик вне окна — закрыть</div>
            </div>
        </div>
    );
}