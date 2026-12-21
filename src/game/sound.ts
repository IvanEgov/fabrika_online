import { useGameStore } from '../state/store';

let ctx: AudioContext | null = null;

export function unlockAudio(): void {
    if (!ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
}

function blip(freq: number, dur: number, type: OscillatorType, gain: number, delay = 0, slideTo?: number): void {
    if (useGameStore.getState().muted) return;
    if (!ctx || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(gain * 0.14, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
}

export const sfx = {
    hit: () => blip(180, 0.06, 'square', 0.55, 0, 120),
    break: () => { blip(320, 0.1, 'triangle', 0.9, 0, 90); blip(140, 0.22, 'sawtooth', 0.5, 0.05, 60); },
    pickup: () => blip(880, 0.06, 'sine', 0.5, 0, 1240),
    deposit: () => { blip(520, 0.08, 'sine', 0.6); blip(700, 0.1, 'sine', 0.5, 0.06); },
    spawn: () => blip(760, 0.09, 'sine', 0.28, 0, 1080),
    belt: () => blip(300, 0.05, 'square', 0.32, 0, 420),
    rotate: () => blip(560, 0.05, 'triangle', 0.4, 0, 720),
    remove: () => blip(240, 0.14, 'sawtooth', 0.45, 0, 90),
    export: () => { blip(700, 0.07, 'triangle', 0.5); blip(1050, 0.1, 'triangle', 0.45, 0.06); },
    produce: () => { blip(523, 0.1, 'sine', 0.8); blip(784, 0.14, 'sine', 0.7, 0.09); },
    built: () => { blip(392, 0.22, 'triangle', 0.8); blip(523, 0.26, 'triangle', 0.6, 0.05); },
    coin: () => { blip(880, 0.07, 'square', 0.5); blip(1318, 0.1, 'square', 0.4, 0.06); },
    buy: () => blip(440, 0.12, 'sine', 0.7, 0, 330),
    place: () => blip(120, 0.16, 'triangle', 1.0, 0, 70),
    level: () => { [523, 659, 784, 1046].forEach((f, i) => blip(f, 0.12, 'sine', 0.7, i * 0.07)); },
    open: () => blip(660, 0.1, 'sine', 0.6, 0, 880),
    error: () => blip(110, 0.15, 'sawtooth', 0.5),
    quest: () => { blip(659, 0.1, 'sine', 0.8); blip(880, 0.18, 'sine', 0.7, 0.09); },
    robot: () => blip(980, 0.09, 'square', 0.5, 0, 1250),
    victory: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => blip(f, 0.2, 'triangle', 0.7, i * 0.09)); },
};