/**
 * Sounds are synthesised, not recorded: a short filtered noise burst is close to wood on wood,
 * and nothing has to be downloaded or licensed. The context is created on the first move,
 * because browsers only allow audio after a user gesture.
 */
type Kind = 'move' | 'capture' | 'check' | 'end' | 'low-time';

let context: AudioContext | null = null;
let enabled = localStorage.getItem('gambit.sound') !== 'off';

export function setSoundEnabled(on: boolean) {
  enabled = on;
  localStorage.setItem('gambit.sound', on ? 'on' : 'off');
}

export const soundEnabled = () => enabled;

function audio(): AudioContext | null {
  if (!enabled || typeof AudioContext === 'undefined') return null;
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  return context;
}

function knock(ctx: AudioContext, at: number, pitch: number, gain: number) {
  const length = Math.floor(ctx.sampleRate * 0.06);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  filter.Q.value = 6;
  const volume = ctx.createGain();
  volume.gain.value = gain;
  source.connect(filter).connect(volume).connect(ctx.destination);
  source.start(at);
}

function tone(ctx: AudioContext, at: number, frequency: number, duration: number, gain = 0.08) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = frequency;
  const volume = ctx.createGain();
  volume.gain.setValueAtTime(gain, at);
  volume.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  osc.connect(volume).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + duration);
}

export function play(kind: Kind) {
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime;
  switch (kind) {
    case 'move':
      knock(ctx, now, 900, 1.4);
      break;
    case 'capture':
      knock(ctx, now, 700, 1.6);
      knock(ctx, now + 0.045, 1100, 1);
      break;
    case 'check':
      knock(ctx, now, 900, 1.4);
      tone(ctx, now + 0.02, 880, 0.18, 0.05);
      break;
    case 'end':
      tone(ctx, now, 523, 0.25);
      tone(ctx, now + 0.16, 392, 0.4);
      break;
    case 'low-time':
      tone(ctx, now, 1320, 0.08, 0.04);
      break;
  }
}

/** Which sound fits a move written in SAN. */
export function soundFor(san: string): Kind {
  if (san.endsWith('#') || san.endsWith('+')) return 'check';
  return san.includes('x') ? 'capture' : 'move';
}
