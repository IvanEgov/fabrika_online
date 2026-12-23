import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import { doc, setDoc, getDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../services/firebase';
import { useGameStore } from '../state/store';
import { TECHS } from '../game/techs';
import { BUILDINGS, ALL_ITEMS } from '../game/config';
import { SKILLS } from '../game/skillCategories';

type Tone = 'ok' | 'warn' | 'bad' | 'info';

interface Row { label: string; value: string; tone: Tone }

interface CloudState { phase: 'idle' | 'run' | 'ok' | 'fail'; ms: number; msg: string }

const COLORS: Record<Tone, string> = {
    ok: '#7ef0b2',
    warn: '#f6ad55',
    bad: '#ff8a8a',
    info: '#9fb0c6',
};

function mask(key: string): string {
    if (!key) return '—';
    if (key.length <= 12) return key;
    return key.slice(0, 8) + '…' + key.slice(-4);
}

export function Diagnostics() {
    const enabled = useMemo(() => {
        if (typeof window === 'undefined') return false;
        return new URLSearchParams(window.location.search).has('diag');
    }, []);

    const money = useGameStore((s) => s.money);
    const inventory = useGameStore((s) => s.inventory);
    const buildings = useGameStore((s) => s.buildings);
    const belts = useGameStore((s) => s.belts);
    const techs = useGameStore((s) => s.techs);
    const level = useGameStore((s) => s.level);
    const islandRadius = useGameStore((s) => s.islandRadius);

    const [user, setUser] = useState<User | null>(auth.currentUser);
    const [cloud, setCloud] = useState<CloudState>({ phase: 'idle', ms: 0, msg: '' });
    const [errors, setErrors] = useState<string[]>([]);
    const [fps, setFps] = useState(0);
    const [, force] = useState(0);
    const [copied, setCopied] = useState(false);
    const frames = useRef(0);
    const last = useRef(performance.now());

    useEffect(() => {
        if (!enabled) return;
        const off = onAuthStateChanged(auth, (u) => setUser(u));
        return () => off();
    }, [enabled]);

    useEffect(() => {
        if (!enabled) return;
        let raf = 0;
        const loop = () => {
            frames.current++;
            const now = performance.now();
            if (now - last.current >= 1000) {
                setFps(Math.round((frames.current * 1000) / (now - last.current)));
                frames.current = 0;
                last.current = now;
            }
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(raf);
    }, [enabled]);

    useEffect(() => {
        if (!enabled) return;
        const push = (msg: string) => setErrors((e) => [...e.slice(-4), msg]);
        const onErr = (ev: ErrorEvent) => push(ev.message || 'error');
        const onRej = (ev: PromiseRejectionEvent) => {
            const r = ev.reason as unknown;
            push(r instanceof Error ? r.message : String(r));
        };
        window.addEventListener('error', onErr);
        window.addEventListener('unhandledrejection', onRej);
        const id = setInterval(() => force((n) => n + 1), 1000);
        return () => {
            window.removeEventListener('error', onErr);
            window.removeEventListener('unhandledrejection', onRej);
            clearInterval(id);
        };
    }, [enabled]);

    const runCloud = useCallback(async () => {
        if (!user) {
            setCloud({ phase: 'fail', ms: 0, msg: 'Сначала войдите в аккаунт' });
            return;
        }
        setCloud({ phase: 'run', ms: 0, msg: 'Пишем и читаем…' });
        const t0 = performance.now();
        const ref = doc(db, 'saves', user.uid + '_diag');
        const stamp = Date.now();
        try {
            await setDoc(ref, { userId: user.uid, slot: 'diag', clientAt: stamp, updatedAt: serverTimestamp() }, { merge: true });
            const snap = await getDoc(ref);
            const back = snap.exists() ? (snap.data().clientAt as number) : -1;
            await deleteDoc(ref);
            const ms = Math.round(performance.now() - t0);
            if (back === stamp) setCloud({ phase: 'ok', ms, msg: 'Запись и чтение прошли, тестовый документ удалён' });
            else setCloud({ phase: 'fail', ms, msg: 'Документ прочитан, но данные не совпали' });
        } catch (e: unknown) {
            const ms = Math.round(performance.now() - t0);
            setCloud({ phase: 'fail', ms, msg: e instanceof Error ? e.message : String(e) });
        }
    }, [user]);

    if (!enabled) return null;

    const opts = auth.app.options;
    const projectId = opts.projectId ?? '';
    const authDomain = opts.authDomain ?? '';
    const host = window.location.host;
    const invKeys = Object.keys(inventory).length;
    const invComplete = ALL_ITEMS.every((it) => typeof inventory[it] === 'number' && Number.isFinite(inventory[it]));
    const contentOk = TECHS.length >= 45 && Object.keys(BUILDINGS).length >= 45 && SKILLS.length >= 40;
    const domainAllowed = host.endsWith('.web.app') || host.endsWith('.firebaseapp.com') || host === 'localhost';

    const rows: Row[] = [
        { label: 'Режим сборки', value: import.meta.env.PROD ? 'production' : 'development', tone: import.meta.env.PROD ? 'ok' : 'warn' },
        { label: 'Хост', value: host, tone: 'info' },
        { label: 'Протокол', value: window.location.protocol, tone: window.location.protocol === 'https:' ? 'ok' : 'warn' },
        { label: 'Firebase projectId', value: projectId || 'НЕ ЗАДАН', tone: projectId ? 'ok' : 'bad' },
        { label: 'authDomain', value: authDomain || 'НЕ ЗАДАН', tone: authDomain ? 'ok' : 'bad' },
        { label: 'apiKey', value: mask(opts.apiKey ?? ''), tone: opts.apiKey ? 'ok' : 'bad' },
        { label: 'Домен похож на разрешённый', value: domainAllowed ? 'да' : 'нужно добавить в Authorized domains', tone: domainAllowed ? 'ok' : 'warn' },
        { label: 'Авторизация', value: user ? (user.email ?? user.uid) : 'не выполнен вход', tone: user ? 'ok' : 'warn' },
        {
            label: 'Облако Firestore',
            value: cloud.phase === 'idle' ? 'не проверено — нажмите кнопку' : cloud.phase === 'run' ? 'проверка…' : cloud.phase === 'ok' ? 'OK · ' + cloud.ms + ' мс' : 'ОШИБКА · ' + cloud.msg,
            tone: cloud.phase === 'ok' ? 'ok' : cloud.phase === 'fail' ? 'bad' : 'warn',
        },
        { label: 'Технологий в бандле', value: TECHS.length + ' (ожидается 45)', tone: TECHS.length >= 45 ? 'ok' : 'bad' },
        { label: 'Зданий в бандле', value: Object.keys(BUILDINGS).length + ' (ожидается 45)', tone: Object.keys(BUILDINGS).length >= 45 ? 'ok' : 'bad' },
        { label: 'Навыков в бандле', value: SKILLS.length + ' (ожидается 40)', tone: SKILLS.length >= 40 ? 'ok' : 'bad' },
        { label: 'Свежесть бандла', value: contentOk ? 'актуальная версия' : 'СТАРЫЙ БАНДЛ — нужен новый деплой', tone: contentOk ? 'ok' : 'bad' },
        { label: 'Ключей инвентаря', value: invKeys + ' / ' + ALL_ITEMS.length, tone: invComplete && invKeys === ALL_ITEMS.length ? 'ok' : 'bad' },
        { label: 'Деньги конечны', value: Number.isFinite(money) ? String(Math.floor(money)) : 'NaN — сейв битый', tone: Number.isFinite(money) ? 'ok' : 'bad' },
        { label: 'Состояние мира', value: 'ур.' + level + ' · зданий ' + buildings.length + ' · лент ' + Object.keys(belts).length + ' · техн. ' + techs.length + ' · R' + islandRadius, tone: 'info' },
        { label: 'FPS', value: fps ? String(fps) : 'измеряем…', tone: fps >= 45 ? 'ok' : fps > 0 ? 'warn' : 'info' },
        { label: 'Ошибок перехвачено', value: errors.length ? String(errors.length) : '0', tone: errors.length ? 'bad' : 'ok' },
    ];

    const report = [
        'FABRIKA ONLINE — отчёт диагностики',
        new Date().toISOString(),
        ...rows.map((r) => r.label + ': ' + r.value),
        ...(errors.length ? ['Ошибки:', ...errors] : []),
    ].join('\n');

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(report);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
        } catch {
            setCopied(false);
        }
    };

    return (
        <div
            style={{
                position: 'fixed', top: 8, left: '50%', transform: 'translateX(-50%)',
                zIndex: 9999, width: 'min(560px, 94vw)', maxHeight: '92vh', overflowY: 'auto',
                background: 'rgba(6,10,20,0.96)', border: '1px solid #4fd1c5', borderRadius: 12,
                padding: '12px 14px', color: '#e8eef7',
                font: '12px/1.5 Consolas, Menlo, monospace',
                boxShadow: '0 12px 48px rgba(0,0,0,0.7)',
            }}
        >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <b style={{ color: '#4fd1c5', letterSpacing: 1 }}>🩺 ДИАГНОСТИКА ПРОДА</b>
                <a href={window.location.pathname} style={{ color: '#5a6b82', textDecoration: 'none' }}>закрыть ✕</a>
            </div>

            {rows.map((r) => (
                <div key={r.label} style={{ display: 'flex', gap: 8, justifyContent: 'space-between', padding: '3px 0', borderBottom: '1px solid rgba(53,69,95,0.4)' }}>
                    <span style={{ color: '#7b8ca3', flex: '0 0 46%' }}>{r.label}</span>
                    <span style={{ color: COLORS[r.tone], textAlign: 'right', wordBreak: 'break-word' }}>{r.value}</span>
                </div>
            ))}

            {errors.length > 0 && (
                <div style={{ marginTop: 8, padding: 8, background: 'rgba(255,138,138,0.1)', border: '1px solid rgba(255,138,138,0.4)', borderRadius: 6 }}>
                    {errors.map((e, i) => <div key={i} style={{ color: '#ffc9c9' }}>• {e}</div>)}
                </div>
            )}

            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button
                    onClick={() => void runCloud()}
                    disabled={cloud.phase === 'run'}
                    style={{
                        flex: 1, padding: '8px 10px', cursor: cloud.phase === 'run' ? 'wait' : 'pointer',
                        background: 'linear-gradient(135deg,#1f6f68,#2fa79c)', color: '#04121f',
                        border: 'none', borderRadius: 7, fontWeight: 700, fontFamily: 'inherit',
                    }}
                >
                    {cloud.phase === 'run' ? '⏳ Проверяем облако…' : '☁️ Проверить облако'}
                </button>
                <button
                    onClick={() => void copy()}
                    style={{
                        flex: 1, padding: '8px 10px', cursor: 'pointer',
                        background: '#1e2b42', color: '#e8eef7', border: '1px solid #35455f',
                        borderRadius: 7, fontWeight: 700, fontFamily: 'inherit',
                    }}
                >
                    {copied ? '✓ Скопировано' : '📋 Скопировать отчёт'}
                </button>
            </div>

            <div style={{ marginTop: 8, color: '#5a6b82' }}>
                Панель видна только при <b>?diag=1</b> в адресе. Обычные игроки её не увидят.
            </div>
        </div>
    );
}