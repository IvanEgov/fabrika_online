import { useAuthStore } from '../state/authStore';
import './SessionVeil.css';

const PHASE_TEXT: Record<string, { title: string; sub: string }> = {
    flush: { title: 'Сохраняем остров', sub: 'Записываем прогресс текущего аккаунта в облако' },
    wipe: { title: 'Очищаем мир', sub: 'Остров не должен достаться другому аккаунту' },
    load: { title: 'Загружаем остров', sub: 'Читаем сейв входящего аккаунта' },
    claim: { title: 'Создаём остров', sub: 'Новый аккаунт начинает с чистого берега' },
    switching: { title: 'Сменяем владельца', sub: 'Мир перепривязывается к аккаунту' },
};

export function SessionVeil() {
    const switching = useAuthStore((s) => s.switching);
    const phase = useAuthStore((s) => s.phase);
    const name = useAuthStore((s) => s.name);
    const user = useAuthStore((s) => s.user);

    if (!switching) return null;
    const info = PHASE_TEXT[phase] ?? PHASE_TEXT.switching;
    const who = name || user?.email || 'Гость';

    return (
        <div className="veil" role="alert" aria-live="polite">
            <div className="veil-aurora" />
            <div className="veil-card">
                <div className="veil-belt">
                    {Array.from({ length: 7 }).map((_, i) => (
                        <span key={i} className="veil-crate" style={{ animationDelay: (i * 0.18) + 's' }}>
                            {['📦', '🔲', '🧱', '⚙️', '🔩', '💠', '🎯'][i]}
                        </span>
                    ))}
                </div>
                <div className="veil-title">{info.title}</div>
                <div className="veil-sub">{info.sub}</div>
                <div className="veil-who">{user ? '👤 ' + who : '🔐 Гость'}</div>
                <div className="veil-track"><i /></div>
            </div>
        </div>
    );
}