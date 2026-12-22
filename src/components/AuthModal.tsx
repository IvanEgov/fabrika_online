import { useState } from 'react';
import { useAuthStore } from '../state/authStore';
import { login, register, loginWithGoogle, resetPassword } from '../services/auth';
import { unlockAudio, sfx } from '../game/sound';

export function AuthModal() {
    const user = useAuthStore((s) => s.user);
    const modalOpen = useAuthStore((s) => s.modalOpen);
    const setModalOpen = useAuthStore((s) => s.setModalOpen);

    const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState('');

    if (user || !modalOpen) return null;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            if (mode === 'login') {
                await login(email, password);
                sfx.quest();
                setModalOpen(false);
            } else if (mode === 'register') {
                await register(email, password);
                sfx.level();
                setModalOpen(false);
            } else if (mode === 'reset') {
                await resetPassword(email);
                setSuccess('Письмо для сброса пароля отправлено!');
            }
        } catch (err: any) {
            setError(getAuthError(err.code));
        } finally {
            setLoading(false);
        }
    };

    const handleGoogle = async () => {
        setError('');
        setLoading(true);
        try {
            await loginWithGoogle();
            sfx.quest();
            setModalOpen(false);
        } catch (err: any) {
            setError(getAuthError(err.code));
        } finally {
            setLoading(false);
        }
    };

    const getAuthError = (code: string): string => {
        const errors: Record<string, string> = {
            'auth/user-not-found': 'Пользователь не найден',
            'auth/wrong-password': 'Неверный пароль',
            'auth/email-already-in-use': 'Email уже зарегистрирован',
            'auth/weak-password': 'Пароль слишком слабый (минимум 6 символов)',
            'auth/invalid-email': 'Некорректный email',
            'auth/too-many-requests': 'Слишком много попыток, подождите',
            'auth/popup-closed-by-user': 'Окно входа было закрыто',
        };
        return errors[code] || 'Произошла ошибка: ' + code;
    };

    return (
        <div className="modal-scrim auth-scrim" onClick={() => setModalOpen(false)}>
            <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
                <button className="auth-close" onClick={() => setModalOpen(false)}>✕</button>

                <div className="auth-logo">🏭 FABRIKA<span>ONLINE</span></div>
                <div className="auth-subtitle">Облачные сохранения и мультиплеер</div>

                <div className="auth-tabs">
                    <button
                        className={mode === 'login' ? 'active' : ''}
                        onClick={() => { setMode('login'); setError(''); setSuccess(''); }}
                    >
                        Вход
                    </button>
                    <button
                        className={mode === 'register' ? 'active' : ''}
                        onClick={() => { setMode('register'); setError(''); setSuccess(''); }}
                    >
                        Регистрация
                    </button>
                </div>

                {error && <div className="auth-error">{error}</div>}
                {success && <div className="auth-success">{success}</div>}

                <form onSubmit={handleSubmit}>
                    <input
                        type="email"
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        disabled={loading}
                    />

                    {mode !== 'reset' && (
                        <input
                            type="password"
                            placeholder="Пароль"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required={mode === 'login'}
                            minLength={6}
                            disabled={loading}
                        />
                    )}

                    <button type="submit" className="auth-submit" disabled={loading}>
                        {loading ? '⏳ Подождите...' : mode === 'login' ? '🔑 Войти' : mode === 'register' ? '✨ Создать аккаунт' : '📧 Сбросить пароль'}
                    </button>
                </form>

                {mode === 'login' && (
                    <button
                        className="auth-forgot"
                        onClick={() => { setMode('reset'); setError(''); setSuccess(''); }}
                    >
                        Забыли пароль?
                    </button>
                )}

                <div className="auth-divider">
                    <span>или</span>
                </div>

                <button className="auth-google" onClick={handleGoogle} disabled={loading}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Войти через Google
                </button>

                <button
                    className="auth-skip"
                    onClick={() => { unlockAudio(); setModalOpen(false); }}
                >
                    Играть без аккаунта
                </button>
            </div>
        </div>
    );
}