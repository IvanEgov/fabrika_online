import { useGameStore } from '../state/store';
import { BUILDINGS, RECIPES, ROBOTS } from '../game/config';
import { recipeText, robotPrice } from '../game/economy';
import { unlockAudio, sfx } from '../game/sound';
import type { BuildingType, RobotKind } from '../game/types';

export function BuildPanel() {
    const money = useGameStore((s) => s.money);
    const level = useGameStore((s) => s.level);
    const placing = useGameStore((s) => s.placing);
    const setPlacing = useGameStore((s) => s.setPlacing);
    const buildings = useGameStore((s) => s.buildings);
    const robots = useGameStore((s) => s.robots);
    const buyRobot = useGameStore((s) => s.buyRobot);
    const types = Object.keys(BUILDINGS) as BuildingType[];
    const kinds: RobotKind[] = ['breaker', 'hauler'];

    return (
        <div className="build-panel">
            {types.map((t) => {
                const cfg = BUILDINGS[t];
                const r = RECIPES[t];
                const locked = !!cfg.unlockLevel && level < cfg.unlockLevel;
                const afford = money >= cfg.price;
                const active = placing === t;
                const count = buildings.filter((b) => b.type === t).length;
                return (
                    <button
                        key={t}
                        className={'build-btn' + (active ? ' active' : '') + (locked ? ' locked' : '')}
                        disabled={locked || (!afford && !active)}
                        title={locked ? 'Откроется на уровне ' + cfg.unlockLevel : t === 'warehouse' ? '⚡ +5 энергии · приёмник ресурсов' : r ? recipeText(r) : cfg.name}
                        onClick={() => { unlockAudio(); setPlacing(active ? null : t); }}
                    >
                        <div className="build-name">{locked ? '🔒' : cfg.icon} {cfg.name}{count > 0 ? <span className="build-count">×{count}</span> : null}</div>
                        <div className="build-meta">{locked ? 'ур. ' + cfg.unlockLevel : cfg.w + '×' + cfg.h + ' · 💰' + cfg.price}</div>
                    </button>
                );
            })}
            <span className="build-sep" />
            {kinds.map((k) => {
                const cfg = ROBOTS[k];
                const count = robots.filter((r) => r.kind === k).length;
                const max = count >= cfg.max;
                const price = robotPrice(k, count);
                return (
                    <button
                        key={k}
                        className={'build-btn robot ' + k}
                        disabled={max || money < price}
                        title={k === 'breaker' ? 'Ломает узлы — ресурсы высыпались на землю' : 'Носит россыпь в здания, а продукцию на склад/рынок'}
                        onClick={() => { unlockAudio(); if (buyRobot(k)) sfx.robot(); else sfx.error(); }}
                    >
                        <div className="build-name">{cfg.badge} {cfg.name}{count > 0 ? <span className="build-count">×{count}</span> : null}</div>
                        <div className="build-meta">{max ? 'МАКС ' + cfg.max : '💰' + price}</div>
                    </button>
                );
            })}
            {placing && <div className="build-hint">ЛКМ — поставить<br />ПКМ / Esc — отмена</div>}
        </div>
    );
}