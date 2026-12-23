import { useEffect, useState } from 'react';
import { useAuthStore } from '../state/authStore';
import { register, login, loginGoogle, resetPassword } from '../services/auth';
import { unlockAudio, sfx } from '../game/sound';

type Tab = 'login' | 'register';

function message(e: unknown): string {
    const code = (e as { code?: string })?.code ?? '';
    const map: Record<string, string> = {
        'auth/invalid-email': 'Неверный формат почты',
        'auth/user-not-found': 'Пользователь не найден',
        'auth/wrong-password': 'Неверный пароль',
        'auth/invalid-credential': 'Неверная почта или пароль',
        'auth/email-already-in-use': 'Почта уже зарегистрирована',
        'auth/weak-password': 'Пароль слишком короткий — минимум 6 символов',
        'auth/popup-closed-by-user': 'Окно входа закрыто',
        'auth/unauthorized-domain': 'Домен не разрешён в Firebase',
        'auth/operation-not-allowed': 'Способ входа отключён в Firebase',
        'auth/network-request-failed': 'Нет соединения с сетью',
    };
    return map[code] ?? (e instanceof Error ? e.message : String(e));
}

export function AuthModal() {
    const open = useAuthStore((s) => s.modalOpen);
    const setOpen = useAuthStore((s) => s.setModalOpen);
    const [tab, setTab] = useState<Tab>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [pass, setPass] = useState('');
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const [ok, setOk] = useState('');

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open, setOpen]);

    if (!open) return null;

    const submit = async () => {
        setErr(''); setOk(''); setBusy(true);
        try {
            if (tab === 'register') {
                if (name.trim().length < 2) { setErr('Введите имя игрока — минимум 2 символа'); setBusy(false); return; }
                await register(email.trim(), pass, name);
            } else {
                await login(email.trim(), pass);
            }
            sfx.quest();
            setOpen(false);
        } catch (e: unknown) {
            setErr(message(e));
            sfx.error();
        }
        setBusy(false);
    };

    const google = async () => {
        setErr(''); setBusy(true);
        try { await loginGoogle(); sfx.quest(); setOpen(false); }
        catch (e: unknown) { setErr(message(e)); sfx.error(); }
        setBusy(false);
    };

    const forgot = async () => {
        if (!email.trim()) { setErr('Введите почту для восстановления'); return; }
        setBusy(true);
        try { await resetPassword(email.trim()); setOk('Письмо отправлено на ' + email.trim()); }
        catch (e: unknown) { setErr(message(e)); }
        setBusy(false);
    };

    return (
        <div className="modal-scrim auth-scrim" onClick={() => setOpen(false)}>
            <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
                <button className="auth-close" onClick={() => setOpen(false)}>✕</button>
                <div className="auth-logo">🏭 FABRIKA <span>ONLINE</span></div>
                <div className="auth-subtitle">Имя игрока видно всем, прогресс хранится в облаке</div>

                <div className="auth-tabs">
                    <button className={tab === 'login' ? 'active' : ''} onClick={() => { unlockAudio(); setTab('login'); setErr(''); }}>Вход</button>
                    <button className={tab === 'register' ? 'active' : ''} onClick={() => { unlockAudio(); setTab('register'); setErr(''); }}>Регистрация</button>
                </div>

                {err && <div className="auth-error">{err}</div>}
                {ok && <div className="auth-success">{ok}</div>}

                <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
                    {tab === 'register' && (
                        <input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="Имя игрока" autoComplete="nickname" />
                    )}
                    <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Почта" type="email" autoComplete="email" />
                    <input value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Пароль" type="password" autoComplete={tab === 'register' ? 'new-password' : 'current-password'} />
                    <button className="auth-submit" type="submit" disabled={busy}>
                        {busy ? '⏳ Подождите…' : tab === 'register' ? 'Создать остров' : 'Войти'}
                    </button>
                </form>

                {tab === 'login' && <button className="auth-forgot" onClick={() => void forgot()}>Забыли пароль?</button>}

                <div className="auth-divider"><span>или</span></div>
                <button className="auth-google" onClick={() => void google()} disabled={busy}>
                    <span style={{ fontWeight: 800, color: '#4285F4' }}>G</span> Войти через Google
                </button>
                <button className="auth-skip" onClick={() => setOpen(false)}>Играть без аккаунта</button>
            </div>
        </div>
    );
}