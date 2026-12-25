// All sounds are synthesised: filtered noise for contact, short low tones for weight.

let ctx: AudioContext | null = null;
let out: GainNode;
let noise: AudioBuffer;
let muted = false;

export function setMuted(value: boolean): void {
  muted = value;
}

/** Browsers only allow audio after a gesture, so the context is made on first use. */
function ready(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function envelope(ac: AudioContext, at: number, volume: number, length: number): GainNode {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}

function hiss(ac: AudioContext, delay: number, freq: number, q: number, volume: number, length: number): void {
  const at = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noise;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  filter.Q.value = q;
  src.connect(filter).connect(envelope(ac, at, volume, length));
  src.start(at, Math.random() * 0.2, length);
}

function tone(ac: AudioContext, delay: number, from: number, to: number, volume: number, length: number, type: OscillatorType = 'sine'): void {
  const at = ac.currentTime + delay;
  const osc = ac.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(ac, at, volume, length));
  osc.start(at);
  osc.stop(at + length);
}

export type Sound = 'step' | 'push' | 'lock' | 'bump' | 'undo' | 'win';

export function play(sound: Sound): void {
  const ac = ready();
  if (!ac) return;
  switch (sound) {
    case 'step':
      hiss(ac, 0, 900 + Math.random() * 250, 1.6, 0.16, 0.04);
      break;
    case 'push':
      hiss(ac, 0, 380, 0.9, 0.3, 0.11);
      tone(ac, 0.02, 105, 58, 0.55, 0.12);
      break;
    case 'lock':
      hiss(ac, 0, 380, 0.9, 0.25, 0.09);
      tone(ac, 0.03, 120, 52, 0.7, 0.17);
      hiss(ac, 0.07, 2300, 6, 0.4, 0.05);
      tone(ac, 0.07, 392, 388, 0.13, 0.24, 'triangle');
      break;
    case 'bump':
      tone(ac, 0, 78, 50, 0.35, 0.07);
      break;
    case 'undo':
      hiss(ac, 0, 1500, 3, 0.16, 0.035);
      break;
    case 'win':
      [196, 247, 294, 392].forEach((f, i) => {
        tone(ac, 0.18 + i * 0.1, f, f * 0.995, 0.2, 0.34, 'triangle');
        hiss(ac, 0.18 + i * 0.1, 1800, 5, 0.12, 0.03);
      });
      break;
  }
}
