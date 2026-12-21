import { useGameStore } from '../state/store';
import { BUILDINGS, RECIPES, ROBOTS, BELT, SPLITTER, SLOT_CAP } from '../game/config';
import { recipeText, robotPrice } from '../game/economy';
import { isStorage, slotCount, storageEnergy } from '../game/storage';
import { techEffects, buildingTech, TECH_BY_ID } from '../game/techs';
import { DIR_ARROW } from '../game/grid';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, RobotKind } from '../game/types';

const ORDER: BuildingType[] = [
    'furnace', 'sawmill', 'smelter', 'glassworks', 'workshop', 'lab', 'megafurnace',
    'store1', 'warehouse', 'store9',
];

export function BuildPanel() {
    const money = useGameStore((s) => s.money);
    const level = useGameStore((s) => s.level);
    const techs = useGameStore((s) => s.techs);
    const tool = useGameStore((s) => s.tool);
    const setTool = useGameStore((s) => s.setTool);
    const buildings = useGameStore((s) => s.buildings);
    const belts = useGameStore((s) => s.belts);
    const splitters = useGameStore((s) => s.splitters);
    const beltDir = useGameStore((s) => s.beltDir);
    const rotateBelt = useGameStore((s) => s.rotateBelt);
    const robots = useGameStore((s) => s.robots);
    const buyRobot = useGameStore((s) => s.buyRobot);
    const setTechOpen = useGameStore((s) => s.setTechOpen);
    const kinds: RobotKind[] = ['breaker', 'hauler'];
    const flowLocked = level < BELT.unlockLevel;
    const beltCount = Object.keys(belts).length;
    const splitCount = Object.keys(splitters).length;
    const eff = techEffects(techs);

    return (
        <div className="build-panel">
            {ORDER.map((t) => {
                const cfg = BUILDINGS[t];
                const r = RECIPES[t];
                const needTech = buildingTech(t);
                const techLocked = !!needTech && !techs.includes(needTech);
                const lvlLocked = !!cfg.unlockLevel && level < cfg.unlockLevel;
                const locked = techLocked || lvlLocked;
                const afford = money >= cfg.price;
                const active = tool?.kind === 'build' && tool.type === t;
                const count = buildings.filter((b) => b.type === t).length;
                const store = isStorage(t);
                const lockText = techLocked && needTech ? 'технология «' + TECH_BY_ID[needTech].name + '»' : 'ур. ' + cfg.unlockLevel;
                return (
                    <button
                        key={t}
                        className={'build-btn' + (active ? ' active' : '') + (locked ? ' locked' : '') + (store ? ' store' : '')}
                        disabled={(!afford && !active) || locked}
                        title={locked ? 'Откроется: ' + lockText : store ? slotCount(t) + ' ячеек × ' + SLOT_CAP + ' шт · ⚡+' + storageEnergy(t) : r ? recipeText(r) : cfg.name}
                        onClick={() => {
                            unlockAudio();
                            if (techLocked) { setTechOpen(true); sfx.open(); return; }
                            setTool(active ? null : { kind: 'build', type: t });
                        }}
                    >
                        <div className="build-name">{locked ? '🔒' : cfg.icon} {cfg.name}{count > 0 ? <span className="build-count">×{count}</span> : null}</div>
                        <div className="build-meta">
                            {locked ? lockText : store ? slotCount(t) + '×' + SLOT_CAP + ' · 💰' + cfg.price : cfg.w + '×' + cfg.h + ' · 💰' + cfg.price}
                        </div>
                    </button>
                );
            })}

            <span className="build-sep" />

            <button
                className={'build-btn belt' + (tool?.kind === 'belt' ? ' active' : '') + (flowLocked ? ' locked' : '')}
                disabled={flowLocked || (money < BELT.price && tool?.kind !== 'belt')}
                title={flowLocked ? 'Откроется на уровне ' + BELT.unlockLevel : 'Тяни мышкой — лента прокладывается по пути. F — поворот. Клик по ленте — фильтр.'}
                onClick={() => { unlockAudio(); setTool(tool?.kind === 'belt' ? null : { kind: 'belt' }); }}
            >
                <div className="build-name">🔗 Лента{beltCount > 0 ? <span className="build-count">×{beltCount}</span> : null}</div>
                <div className="build-meta">{flowLocked ? 'ур. ' + BELT.unlockLevel : '💰' + BELT.price + ' · ' + DIR_ARROW[beltDir]}</div>
            </button>

            <button
                className={'build-btn splitter' + (tool?.kind === 'splitter' ? ' active' : '') + (flowLocked ? ' locked' : '')}
                disabled={flowLocked || (money < SPLITTER.price && tool?.kind !== 'splitter')}
                title={flowLocked ? 'Откроется на уровне ' + SPLITTER.unlockLevel : 'Тройник: один вход, три выхода с фильтрами. Клик по нему — настройка.'}
                onClick={() => { unlockAudio(); setTool(tool?.kind === 'splitter' ? null : { kind: 'splitter' }); }}
            >
                <div className="build-name">🔀 Тройник{splitCount > 0 ? <span className="build-count">×{splitCount}</span> : null}</div>
                <div className="build-meta">{flowLocked ? 'ур. ' + SPLITTER.unlockLevel : '💰' + SPLITTER.price + ' · ' + DIR_ARROW[beltDir]}</div>
            </button>

            {(tool?.kind === 'belt' || tool?.kind === 'splitter') && (
                <button className="build-btn rotate" onClick={() => { unlockAudio(); rotateBelt(); sfx.rotate(); }} title="Повернуть (F)">
                    <div className="build-name">{DIR_ARROW[beltDir]} Поворот</div>
                    <div className="build-meta">клавиша F</div>
                </button>
            )}

            <button
                className={'build-btn demolish' + (tool?.kind === 'demolish' ? ' active' : '')}
                title="Снести ленту, тройник или здание: монеты и всё содержимое возвращаются (X)"
                onClick={() => { unlockAudio(); setTool(tool?.kind === 'demolish' ? null : { kind: 'demolish' }); }}
            >
                <div className="build-name">🗑 Снос</div>
                <div className="build-meta">возврат 50%</div>
            </button>

            <span className="build-sep" />

            {kinds.map((k) => {
                const cfg = ROBOTS[k];
                const count = robots.filter((r) => r.kind === k).length;
                const max = count >= cfg.max + eff.robotMaxBonus;
                const price = robotPrice(k, count);
                return (
                    <button
                        key={k}
                        className={'build-btn robot ' + k}
                        disabled={max || money < price}
                        title={k === 'breaker' ? 'Ломает узлы — ресурсы высыпаются на землю' : 'Носит россыпь на склад и разносит сырьё по цехам'}
                        onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}
                    >
                        <div className="build-name">{cfg.badge} {cfg.name}{count > 0 ? <span className="build-count">×{count}</span> : null}</div>
                        <div className="build-meta">{max ? 'МАКС ' + (cfg.max + eff.robotMaxBonus) : '💰' + price}</div>
                    </button>
                );
            })}

            {tool && (
                <div className="build-hint">
                    {tool.kind === 'belt' ? 'Тяни ЛКМ — прокладка' : tool.kind === 'splitter' ? 'ЛКМ — поставить тройник' : tool.kind === 'demolish' ? 'ЛКМ — снести' : 'ЛКМ — поставить'}
                    <br />ПКМ / Esc — отмена
                </div>
            )}
        </div>
    );
}