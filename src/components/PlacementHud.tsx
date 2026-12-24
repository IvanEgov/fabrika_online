import { useEffect } from 'react';
import { useGameStore } from '../state/store';
import { BUILDINGS, BELT, SPLITTER, TUNNEL, RECIPES, ITEMS } from '../game/config';
import { computeBonuses } from '../game/bonuses';
import { extraCost } from '../game/buildingCosts';
import { storedTotal } from '../game/storage';
import { DIR_ARROW } from '../game/grid';
import { fmtW, drawOf } from '../game/power';
import { unlockAudio, sfx } from '../game/sound';
import type { ItemType } from '../game/types';
import './PlacementHud.css';

export function PlacementHud() {
    const tool = useGameStore((s) => s.tool);
    const beltDir = useGameStore((s) => s.beltDir);
    const tunnelDraft = useGameStore((s) => s.tunnelDraft);
    const buildings = useGameStore((s) => s.buildings);
    const inventory = useGameStore((s) => s.inventory);
    const techs = useGameStore((s) => s.techs);
    const skills = useGameStore((s) => s.skills);
    const money = useGameStore((s) => s.money);
    const setTool = useGameStore((s) => s.setTool);
    const rotateBelt = useGameStore((s) => s.rotateBelt);
    const cancelTunnel = useGameStore((s) => s.cancelTunnel);

    useEffect(() => {
        document.body.classList.toggle('is-placing', tool !== null);
        return () => { document.body.classList.remove('is-placing'); };
    }, [tool]);

    if (!tool) return null;

    const bon = computeBonuses(buildings, techs, skills, Date.now());
    const stored = storedTotal(buildings);
    const have = (it: ItemType) => (inventory[it] ?? 0) + (stored[it] ?? 0);

    const cancel = () => { unlockAudio(); setTool(null); cancelTunnel(); sfx.error(); };

    let icon = '🗑';
    let name = 'Снос';
    let price = 0;
    let size = '';
    let watts = 0;
    let hint = 'ЛКМ по объекту — снести, вернётся 50% стоимости и весь груз';
    let mats: { item: ItemType; need: number }[] = [];
    let note = '';

    if (tool.kind === 'build') {
        const cfg = BUILDINGS[tool.type];
        const r = RECIPES[tool.type];
        icon = cfg.icon;
        name = cfg.name;
        price = Math.round(cfg.price * (1 - bon.buildDiscount));
        size = cfg.w + '×' + cfg.h;
        watts = Math.round(drawOf(tool.type, []) * bon.drawMul);
        const ec = extraCost(tool.type);
        mats = [
            { item: 'frame' as ItemType, need: ec.frame },
            { item: 'glue' as ItemType, need: ec.glue },
            { item: 'tools' as ItemType, need: ec.tools },
        ].filter((m) => m.need > 0);
        hint = 'Тень показывает место · ЛКМ поставить · ПКМ отмена';
        note = r
            ? '⚡ мощность берётся только пока идёт производство'
            : '⚡ работает без производственного цикла';
    } else if (tool.kind === 'belt') {
        icon = '🔗';
        name = 'Лента ' + DIR_ARROW[beltDir];
        price = BELT.price;
        hint = 'Тяни мышкой — проложит цепочку · забор груза со спины';
        note = '🔀 тройник можно поставить прямо поверх готовой ленты';
    } else if (tool.kind === 'splitter') {
        icon = '🔀';
        name = 'Тройник ' + DIR_ARROW[beltDir];
        price = SPLITTER.price;
        hint = 'ЛКМ по ленте — заменит её тройником, направление сохранится';
        note = 'три выхода с фильтрами и приоритетом · клик по готовому открывает настройку';
    } else if (tool.kind === 'tunnel') {
        icon = '🕳️';
        name = tunnelDraft ? 'Тоннель · выбери выход' : 'Тоннель · выбери вход';
        price = TUNNEL.price;
        hint = tunnelDraft
            ? 'Кликни конец по прямой в пределах ' + bon.tunnelRange + ' клеток'
            : 'Проходит под зданиями и лентами · до ' + bon.tunnelRange + ' клеток';
        note = tunnelDraft ? 'вход отмечен на карте фиолетовым кругом' : 'дальность растёт от Механики, Пара, Ж/д и Автоматизации';
    }

    const shortMoney = price > 0 && money < price;
    const shortMats = mats.some((m) => have(m.item) < m.need);
    const blocked = shortMoney || shortMats;
    const canRotate = tool.kind === 'belt' || tool.kind === 'splitter';

    return (
        <div className="place-hud">
            <div className={'place-card' + (blocked ? ' short' : '')}>
                <span className="place-ico">{icon}</span>

                <div className="place-body">
                    <div className="place-name">{name}</div>

                    <div className="place-meta">
                        {price > 0 && (
                            <span className={'cost' + (shortMoney ? ' no' : '')}>
                                {price.toLocaleString('ru-RU')} 💰
                            </span>
                        )}
                        {size && <><span className="sep">·</span><span className="size">{size}</span></>}
                        {watts > 0 && <><span className="sep">·</span><span className="watt">⚡ {fmtW(watts)}</span></>}
                        {price === 0 && <span className="size">возврат 50%</span>}
                    </div>

                    {mats.length > 0 && (
                        <div className="place-mats">
                            {mats.map((m) => {
                                const ok = have(m.item) >= m.need;
                                return (
                                    <span key={m.item} className={'place-mat' + (ok ? ' ok' : ' no')}>
                                        {ITEMS[m.item].icon} {have(m.item)} / {m.need}
                                    </span>
                                );
                            })}
                        </div>
                    )}

                    <div className="place-hint">{hint}</div>
                </div>

                {canRotate && (
                    <button className="place-rotate" title="Повернуть · F"
                        onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }}>
                        {DIR_ARROW[beltDir]}
                        <em>F</em>
                    </button>
                )}

                <button className="place-cancel" title="Отменить размещение" onClick={cancel}>
                    ✕ Отмена
                    <em>ESC</em>
                </button>
            </div>

            {blocked ? (
                <div className="place-note warn">
                    {shortMoney
                        ? '⛔ не хватает ' + Math.ceil(price - money).toLocaleString('ru-RU') + ' 💰'
                        : '⛔ не хватает материалов — произведи их или забери со склада'}
                </div>
            ) : note ? (
                <div className="place-note">{note}</div>
            ) : null}
        </div>
    );
}