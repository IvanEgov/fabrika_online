import { useEffect, useState } from 'react';
import { useGameStore } from '../state/store';
import { useAuthStore } from '../state/authStore';
import { unlockAudio, sfx } from '../game/sound';
import './AccountPanel.css';

export function AccountPanel() {
    const [open, setOpen] = useState(false);
    const [draft, setDraft] = useState('');
    const [editing, setEditing] = useState(false);
    const [leaving, setLeaving] = useState(false);

    const user = useAuthStore((s) => s.user);
    const name = useAuthStore((s) => s.name);
    const worldOwner = useAuthStore((s) => s.worldOwner);
    const switching = useAuthStore((s) => s.switching);
    const cloudError = useAuthStore((s) => s.cloudError);
    const setAuthOpen = useAuthStore((s) => s.setModalOpen);
    const cloudSync = useAuthStore((s) => s.cloudSync);
    const setCloudSync = useAuthStore((s) => s.setCloudSync);
    const lastSyncAt = useAuthStore((s) => s.lastSyncAt);
    const syncing = useAuthStore((s) => s.syncing);
    const syncNow = useAuthStore((s) => s.syncNow);
    const loadFromCloud = useAuthStore((s) => s.loadFromCloud);
    const rename = useAuthStore((s) => s.rename);
    const logoutAndClear = useAuthStore((s) => s.logoutAndClear);
    const switchAccount = useAuthStore((s) => s.switchAccount);

    const cloudBusy = useGameStore((s) => s.cloudBusy);
    const buildings = useGameStore((s) => s.buildings);
    const level = useGameStore((s) => s.level);
    const islandRadius = useGameStore((s) => s.islandRadius);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]);

    const displayName = name || user?.displayName || user?.email?.split('@')[0] || 'Игрок';
    const busy = syncing || cloudBusy || leaving || switching;
    const owned = !!user && worldOwner === user.uid;
    const foreign = !!user && worldOwner !== null && worldOwner !== user.uid;

    const doLogout = async () => {
        if (!window.confirm('Выйти из аккаунта? Остров сохранится в облако, а на экране начнётся новый мир.')) return;
        setLeaving(true);
        try {
            await logoutAndClear();
            sfx.open();
            setOpen(false);
        } finally {
            setLeaving(false);
        }
    };

    const doSwitch = async () => {
        if (!window.confirm('Сменить аккаунт? Текущий остров сохранится, экран очистится для нового входа.')) return;
        setLeaving(true);
        try {
            setOpen(false);
            await switchAccount();
        } finally {
            setLeaving(false);
        }
    };

    const doLoad = async () => {
        if (!user) return;
        if (!window.confirm('Загрузить сейв этого аккаунта? Текущий экран будет заменён.')) return;
        const ok = await loadFromCloud();
        if (ok) sfx.quest(); else sfx.error();
    };

    if (!open) {
        return (
            <button className={'acc-fab' + (user ? ' on' : '') + (foreign ? ' warn' : '')}
                title={user ? 'Аккаунт: ' + displayName : 'Войти в аккаунт'}
                onClick={() => { unlockAudio(); setOpen(true); sfx.open(); }}>
                {foreign ? '⚠' : user ? '👤' : '🔐'}
                <span className="acc-fab-txt">{user ? displayName : 'Войти'}</span>
            </button>
        );
    }

    return (
        <div className="modal-scrim acc-scrim" onClick={() => setOpen(false)}>
            <div className="acc-modal" onClick={(e) => e.stopPropagation()}>
                <div className="acc-head">
                    <div className="acc-title">{user ? '👤 АККАУНТ' : '🔐 ВХОД'}</div>
                    <button className="ctl" onClick={() => setOpen(false)}>✕</button>
                </div>

                {user ? (
                    <>
                        <div className="acc-card">
                            {editing ? (
                                <div className="acc-edit">
                                    <input className="name-edit" value={draft} maxLength={24} autoFocus
                                        onChange={(e) => setDraft(e.target.value)} placeholder="Имя игрока" />
                                    <button className="trade-btn"
                                        onClick={() => { void rename(draft); setEditing(false); sfx.quest(); }}>OK</button>
                                    <button className="trade-btn" onClick={() => setEditing(false)}>✕</button>
                                </div>
                            ) : (
                                <div className="acc-name-row">
                                    <span className="acc-name">{displayName}</span>
                                    <button className="trade-btn"
                                        onClick={() => { unlockAudio(); setDraft(displayName); setEditing(true); sfx.rotate(); }}>✎ Имя</button>
                                </div>
                            )}
                            <div className="acc-email">{user.email ?? 'без почты'}</div>
                            <div className="acc-status">
                                {switching ? '⏳ Смена мира…'
                                    : syncing ? '⏳ Синхронизация…'
                                        : lastSyncAt ? '☁️ Сохранено ' + new Date(lastSyncAt).toLocaleString('ru-RU')
                                            : '☁️ Ещё не сохранялось'}
                            </div>
                            <div className={'acc-owner' + (owned ? '' : ' bad')}>
                                {owned
                                    ? '🏝️ Остров на экране принадлежит этому аккаунту'
                                    : foreign
                                        ? '⚠ Остров на экране от другого аккаунта — запись в облако заблокирована'
                                        : '🏝️ Гостевой остров — войди, чтобы закрепить его за аккаунтом'}
                            </div>
                            <div className="acc-world">
                                🏭 {buildings.length} построек · ⭐ {level} ур. · 🗺 радиус {islandRadius}
                            </div>
                            {cloudError && <div className="acc-err">{cloudError}</div>}
                        </div>

                        <label className="acc-toggle">
                            <input type="checkbox" checked={cloudSync} onChange={(e) => setCloudSync(e.target.checked)} />
                            <span>Автосохранение каждые 15 секунд</span>
                        </label>

                        <div className="acc-actions">
                            <button className="acc-btn" disabled={busy || !owned}
                                onClick={() => { unlockAudio(); void syncNow(); }}>
                                💾 Сохранить сейчас
                            </button>
                            <button className="acc-btn" disabled={busy}
                                onClick={() => { unlockAudio(); void doLoad(); }}>
                                ⬇ Загрузить сейв
                            </button>
                        </div>

                        <button className="acc-switch" disabled={busy}
                            onClick={() => { unlockAudio(); void doSwitch(); }}>
                            🔄 Сменить аккаунт
                        </button>

                        <button className="acc-logout" disabled={busy}
                            onClick={() => { unlockAudio(); void doLogout(); }}>
                            {leaving ? '⏳ Выход…' : '🚪 Выйти из аккаунта'}
                        </button>
                        <div className="acc-note">
                            При выходе и смене аккаунта остров сначала сохраняется в облако, затем экран очищается.
                            Чужой прогресс никогда не записывается в твой сейв.
                        </div>
                    </>
                ) : (
                    <>
                        <div className="acc-card">
                            <div className="acc-name">Гость</div>
                            <div className="acc-world">
                                🏭 {buildings.length} построек · ⭐ {level} ур. · 🗺 радиус {islandRadius}
                            </div>
                            <div className="acc-note">
                                Прогресс живёт только в этом браузере. При входе в аккаунт с готовым сейвом остров
                                будет заменён облачным; если сейва нет — текущий гостевой остров станет твоим.
                            </div>
                            {cloudError && <div className="acc-err">{cloudError}</div>}
                        </div>
                        <button className="acc-btn primary"
                            onClick={() => { unlockAudio(); setOpen(false); setAuthOpen(true); sfx.open(); }}>
                            🔐 Войти или создать остров
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}