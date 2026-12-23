import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import { ITEMS, ALL_ITEMS } from '../game/config';
import { DIR_ARROW, DIR_NAME, DIR_ORDER, turnDir, oppositeDir } from '../game/grid';
import { unlockAudio, sfx } from '../game/sound';
import type { Dir, ItemType, Turn } from '../game/types';

const TURN_LABEL: Record<Turn, string> = { straight: 'Прямо', left: 'Влево', right: 'Вправо' };

function hex(color: number): string {
    return '#' + color.toString(16).padStart(6, '0');
}

function FilterSelect({
    value,
    onChange,
    title,
}: {
    value: ItemType | null;
    onChange: (v: ItemType | null) => void;
    title?: string;
}) {
    const color = value ? hex(ITEMS[value].color) : '#4fd1c5';
    return (
        <div className="filter-select-wrap">
            <span className="filter-dot" style={{ background: color, boxShadow: '0 0 8px ' + color }} />
            <select
                className="slot-select"
                value={value ?? ''}
                title={title}
                onChange={(e) => {
                    unlockAudio();
                    onChange(e.target.value === '' ? null : (e.target.value as ItemType));
                    sfx.rotate();
                }}
            >
                <option value="">Любой ресурс</option>
                {ALL_ITEMS.map((it) => (
                    <option key={it} value={it}>
                        {ITEMS[it].icon} {ITEMS[it].name}
                    </option>
                ))}
            </select>
        </div>
    );
}

export function FlowModal() {
    const flowCell = useGameStore((s) => s.flowCell);
    const setFlowCell = useGameStore((s) => s.setFlowCell);
    const belts = useGameStore((s) => s.belts);
    const splitters = useGameStore((s) => s.splitters);
    const setBeltFilter = useGameStore((s) => s.setBeltFilter);
    const setBeltDir = useGameStore((s) => s.setBeltDir);
    const setSplitterDir = useGameStore((s) => s.setSplitterDir);
    const setSplitterFilter = useGameStore((s) => s.setSplitterFilter);
    const setSplitterOut = useGameStore((s) => s.setSplitterOut);
    const moveSplitterPriority = useGameStore((s) => s.moveSplitterPriority);

    useEffect(() => {
        if (!flowCell) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setFlowCell(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [flowCell, setFlowCell]);

    if (!flowCell) return null;

    const belt = belts[flowCell] ?? null;
    const sp = splitters[flowCell] ?? null;
    const node = belt ?? sp;
    if (!node) return null;

    const k = flowCell;
    const dir: Dir = node.dir;
    const cargo = node.item;

    const setDir = (d: Dir) => {
        if (belt) setBeltDir(k, d);
        else setSplitterDir(k, d);
    };

    return (
        <div className="modal-scrim" onClick={() => setFlowCell(null)}>
            <div className="flow-modal" onClick={(e) => e.stopPropagation()}>
                <div className="inside-head">
                    <div>
                        <div className="inside-title">{belt ? '🔗 Конвейер' : '🔀 Тройник'} · настройка</div>
                        <div className="inside-sub">
                            {belt
                                ? 'Фильтр решает, какой ресурс поедет по этой ленте и что она заберёт из здания позади.'
                                : 'Один вход, три выхода. Каждый выход пропускает только свой ресурс; порядок задаёт приоритет.'}
                        </div>
                    </div>
                    <button className="ctl" onClick={() => setFlowCell(null)}>✕</button>
                </div>

                <div className="flow-dir-row">
                    <div>
                        <div className="flow-label">Выход {DIR_ARROW[dir]} {DIR_NAME[dir]}</div>
                        <div className="flow-hint">Вход сзади: {DIR_ARROW[oppositeDir(dir)]} {DIR_NAME[oppositeDir(dir)]}</div>
                    </div>
                    <div className="dir-pad">
                        {DIR_ORDER.map((d) => (
                            <button
                                key={d}
                                className={'dir-btn' + (d === dir ? ' on' : '')}
                                title={DIR_NAME[d]}
                                onClick={() => { unlockAudio(); setDir(d); sfx.rotate(); }}
                            >
                                {DIR_ARROW[d]}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flow-section">
                    <div className="flow-label">{belt ? 'Фильтр ленты' : 'Фильтр входа'}</div>
                    <FilterSelect
                        value={node.filter}
                        onChange={(v) => { if (belt) setBeltFilter(k, v); else setSplitterFilter(k, v); }}
                        title="Пусто = любой ресурс"
                    />
                    <div className="flow-hint">
                        {cargo
                            ? <>Сейчас везёт: {ITEMS[cargo].icon} {ITEMS[cargo].name}</>
                            : 'Сейчас пусто — груз появится, когда здание позади отдаст ресурс.'}
                    </div>
                </div>

                {sp && (
                    <div className="flow-section">
                        <div className="flow-label">Выходы тройника · порядок = приоритет</div>
                        <div className="splitter-outs">
                            {sp.priority.map((turn, i) => {
                                const outDir = turnDir(sp.dir, turn);
                                const f = sp.outFilters[turn];
                                return (
                                    <div key={turn} className="splitter-out">
                                        <div className="splitter-out-head">
                                            <span className="prio-badge">{i + 1}</span>
                                            <span className="splitter-turn">
                                                {TURN_LABEL[turn]} {DIR_ARROW[outDir]} {DIR_NAME[outDir]}
                                            </span>
                                            <span className="prio-move">
                                                <button
                                                    className="trade-btn"
                                                    disabled={i === 0}
                                                    title="Поднять приоритет"
                                                    onClick={() => { unlockAudio(); moveSplitterPriority(k, turn, -1); sfx.rotate(); }}
                                                >
                                                    ↑
                                                </button>
                                                <button
                                                    className="trade-btn"
                                                    disabled={i === sp.priority.length - 1}
                                                    title="Опустить приоритет"
                                                    onClick={() => { unlockAudio(); moveSplitterPriority(k, turn, 1); sfx.rotate(); }}
                                                >
                                                    ↓
                                                </button>
                                            </span>
                                        </div>
                                        <FilterSelect
                                            value={f}
                                            onChange={(v) => setSplitterOut(k, turn, v)}
                                            title="Какой ресурс уходит в эту сторону"
                                        />
                                    </div>
                                );
                            })}
                        </div>
                        <div className="flow-hint">
                            Груз уходит в первый подходящий выход сверху вниз. Пустой фильтр принимает всё, что не подошло остальным —
                            оставь один такой выход как «остальное», чтобы линия не вставала.
                        </div>
                    </div>
                )}

                <div className="inside-foot">
                    {belt
                        ? 'Лента, направленная В здание, кладёт только отфильтрованный ресурс · лента ОТ здания забирает только его.'
                        : 'Пример: «Прямо» → склад кирпича, «Влево» → склад слитков, «Вправо» (любой) → терминал 📡.'}
                </div>
            </div>
        </div>
    );
}