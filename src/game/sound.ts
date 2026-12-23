/**
 * —интезированный звук фабрики на WebAudio: без внешних ассетов.
 * ћеталл, конвейер, монеты, электричество Ч всЄ генерируетс€ на лету.
 */

type Ctor = typeof AudioContext;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let muted = false;
const lastAt: Record<string, number> = {};

const MASTER_VOLUME = 0.24;

function ensure(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!ctx) {
        const C: Ctor | undefined =
            window.AudioContext ?? (window as unknown as { webkitAudioContext?: Ctor }).webkitAudioContext;
        if (!C) return null;
        try {
            ctx = new C();
            master = ctx.createGain();
            master.gain.value = muted ? 0 : MASTER_VOLUME;
            master.connect(ctx.destination);
        } catch {
            ctx = null;
            master = null;
            return null;
        }
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
}

/** ¬ызываетс€ на первом жесте пользовател€ Ч снимает блокировку автопле€. */
export function unlockAudio(): void {
    const c = ensure();
    if (c && c.state === 'suspended') void c.resume();
}

export function setMuted(v: boolean): void {
    muted = v;
    if (master && ctx) {
        const t = ctx.currentTime;
        master.gain.cancelScheduledValues(t);
        master.gain.setValueAtTime(master.gain.value, t);
        master.gain.linearRampToValueAtTime(v ? 0 : MASTER_VOLUME, t + 0.08);
    }
}

export function isMuted(): boolean {
    return muted;
}

function gate(key: string, ms: number): boolean {
    const now = Date.now();
    if (now - (lastAt[key] ?? 0) < ms) return false;
    lastAt[key] = now;
    return true;
}

function getNoise(c: AudioContext): AudioBuffer {
    if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    const len = Math.floor(c.sampleRate * 0.7);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
    return buf;
}

interface ToneOpts {
    freq: number;
    to?: number;
    type?: OscillatorType;
    dur: number;
    gain?: number;
    delay?: number;
}

function tone(o: ToneOpts): void {
    const c = ensure();
    if (!c || !master || muted) return;
    const t0 = c.currentTime + (o.delay ?? 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
    if (o.to !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.dur);
    }
    const peak = Math.max(0.0002, o.gain ?? 0.16);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.02, o.dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + o.dur + 0.03);
}

interface NoiseOpts {
    dur: number;
    gain?: number;
    freq?: number;
    to?: number;
    q?: number;
    filter?: BiquadFilterType;
    delay?: number;
}

function noise(o: NoiseOpts): void {
    const c = ensure();
    if (!c || !master || muted) return;
    const t0 = c.currentTime + (o.delay ?? 0);
    const src = c.createBufferSource();
    src.buffer = getNoise(c);
    const f = c.createBiquadFilter();
    f.type = o.filter ?? 'bandpass';
    f.frequency.setValueAtTime(Math.max(60, o.freq ?? 1400), t0);
    if (o.to !== undefined) f.frequency.exponentialRampToValueAtTime(Math.max(60, o.to), t0 + o.dur);
    f.Q.value = o.q ?? 1.2;
    const g = c.createGain();
    const peak = Math.max(0.0002, o.gain ?? 0.14);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + Math.min(0.015, o.dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + o.dur + 0.03);
}

export const sfx = {
    open(): void {
        if (!gate('open', 90)) return;
        tone({ freq: 420, to: 660, type: 'sine', dur: 0.13, gain: 0.1 });
        tone({ freq: 840, type: 'triangle', dur: 0.07, gain: 0.04, delay: 0.05 });
    },

    rotate(): void {
        if (!gate('rotate', 45)) return;
        tone({ freq: 900, to: 1200, type: 'square', dur: 0.04, gain: 0.05 });
    },

    belt(): void {
        if (!gate('belt', 55)) return;
        tone({ freq: 240, to: 180, type: 'square', dur: 0.05, gain: 0.05 });
        noise({ dur: 0.07, freq: 2600, to: 1200, gain: 0.05, q: 0.8 });
    },

    place(): void {
        if (!gate('place', 70)) return;
        tone({ freq: 180, to: 70, type: 'triangle', dur: 0.18, gain: 0.2 });
        noise({ dur: 0.13, freq: 900, to: 300, gain: 0.13, q: 0.7 });
    },

    built(): void {
        if (!gate('built', 120)) return;
        tone({ freq: 523, type: 'triangle', dur: 0.12, gain: 0.13 });
        tone({ freq: 659, type: 'triangle', dur: 0.12, gain: 0.12, delay: 0.09 });
        tone({ freq: 784, type: 'triangle', dur: 0.2, gain: 0.13, delay: 0.18 });
        noise({ dur: 0.2, freq: 3000, to: 800, gain: 0.05, delay: 0.18 });
    },

    produce(): void {
        if (!gate('produce', 110)) return;
        tone({ freq: 660, type: 'triangle', dur: 0.06, gain: 0.08 });
        tone({ freq: 990, type: 'sine', dur: 0.08, gain: 0.06, delay: 0.05 });
    },

    export(): void {
        if (!gate('export', 140)) return;
        noise({ dur: 0.22, freq: 600, to: 3200, gain: 0.07, q: 0.9 });
        tone({ freq: 880, to: 1320, type: 'sine', dur: 0.16, gain: 0.08, delay: 0.06 });
    },

    deposit(): void {
        if (!gate('deposit', 70)) return;
        tone({ freq: 300, to: 150, type: 'triangle', dur: 0.09, gain: 0.11 });
        noise({ dur: 0.06, freq: 1200, gain: 0.05, q: 1.4 });
    },

    remove(): void {
        if (!gate('remove', 90)) return;
        noise({ dur: 0.26, freq: 1800, to: 220, gain: 0.16, q: 0.6 });
        tone({ freq: 220, to: 60, type: 'sawtooth', dur: 0.2, gain: 0.09 });
    },

    coin(): void {
        if (!gate('coin', 60)) return;
        tone({ freq: 1318, type: 'sine', dur: 0.09, gain: 0.11 });
        tone({ freq: 1760, type: 'sine', dur: 0.13, gain: 0.09, delay: 0.055 });
    },

    buy(): void {
        if (!gate('buy', 80)) return;
        tone({ freq: 784, type: 'triangle', dur: 0.08, gain: 0.1 });
        tone({ freq: 523, type: 'triangle', dur: 0.14, gain: 0.09, delay: 0.06 });
    },

    hit(): void {
        if (!gate('hit', 65)) return;
        noise({ dur: 0.09, freq: 2200, to: 900, gain: 0.13, q: 1.6 });
        tone({ freq: 150, to: 90, type: 'triangle', dur: 0.07, gain: 0.09 });
    },

    break(): void {
        if (!gate('break', 90)) return;
        noise({ dur: 0.34, freq: 2600, to: 180, gain: 0.2, q: 0.5 });
        tone({ freq: 320, to: 55, type: 'sawtooth', dur: 0.26, gain: 0.11 });
        tone({ freq: 1046, type: 'sine', dur: 0.1, gain: 0.05, delay: 0.1 });
    },

    pickup(): void {
        if (!gate('pickup', 50)) return;
        tone({ freq: 700, to: 1100, type: 'sine', dur: 0.06, gain: 0.07 });
    },

    spawn(): void {
        if (!gate('spawn', 200)) return;
        tone({ freq: 1046, type: 'sine', dur: 0.16, gain: 0.05 });
        tone({ freq: 1568, type: 'sine', dur: 0.12, gain: 0.03, delay: 0.07 });
    },

    robot(): void {
        if (!gate('robot', 120)) return;
        tone({ freq: 300, to: 720, type: 'square', dur: 0.16, gain: 0.07 });
        tone({ freq: 600, to: 1440, type: 'square', dur: 0.12, gain: 0.035, delay: 0.08 });
        noise({ dur: 0.14, freq: 1600, to: 2400, gain: 0.04, delay: 0.05 });
    },

    level(): void {
        if (!gate('level', 200)) return;
        const notes = [523, 659, 784, 1046];
        notes.forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.18, gain: 0.12, delay: i * 0.075 }));
        noise({ dur: 0.3, freq: 4000, to: 1200, gain: 0.04, delay: 0.24 });
    },

    quest(): void {
        if (!gate('quest', 200)) return;
        const notes = [659, 784, 988, 1318];
        notes.forEach((f, i) => tone({ freq: f, type: 'sine', dur: 0.2, gain: 0.12, delay: i * 0.085 }));
        tone({ freq: 330, type: 'triangle', dur: 0.34, gain: 0.06, delay: 0.1 });
    },

    victory(): void {
        if (!gate('victory', 2000)) return;
        const notes = [523, 659, 784, 1046, 1318, 1568];
        notes.forEach((f, i) => {
            tone({ freq: f, type: 'triangle', dur: 0.3, gain: 0.13, delay: i * 0.13 });
            tone({ freq: f * 2, type: 'sine', dur: 0.22, gain: 0.05, delay: i * 0.13 + 0.02 });
        });
        tone({ freq: 261, type: 'sine', dur: 1.1, gain: 0.07, delay: 0.5 });
        noise({ dur: 0.7, freq: 5000, to: 900, gain: 0.05, delay: 0.7 });
    },

    error(): void {
        if (!gate('error', 140)) return;
        tone({ freq: 220, to: 110, type: 'sawtooth', dur: 0.16, gain: 0.1 });
        tone({ freq: 165, to: 82, type: 'square', dur: 0.14, gain: 0.05, delay: 0.04 });
    },
};