/**
 * Every sound of the gala, made here from noise and simple waves: no files and nobody's songs.
 * Each one draws itself on an audio context, into `out`, from a moment on.
 */
type Draw = (context: BaseAudioContext, out: AudioNode, at: number, variant: number) => void;

interface Envelope {
  peak: number;
  dur: number;
  attack?: number;
  hold?: number;
}
interface Tone extends Envelope {
  f: number;
  to?: number;
  type?: OscillatorType;
  lowpass?: number;
}
interface Burst extends Envelope {
  f: number;
  to?: number;
  type?: BiquadFilterType;
  q?: number;
}

const ATTACK = 0.004;
const SILENCE = 0.0001; // exponential ramps cannot reach 0

const noises = new Map<number, AudioBuffer>();
function noise({ sampleRate }: BaseAudioContext): AudioBuffer {
  let buffer = noises.get(sampleRate);
  if (!buffer) {
    buffer = new AudioBuffer({ length: sampleRate * 3, sampleRate, numberOfChannels: 1 });
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noises.set(sampleRate, buffer);
  }
  return buffer;
}

function envelope(
  c: BaseAudioContext,
  out: AudioNode,
  at: number,
  { peak, dur, attack = ATTACK, hold = 0 }: Envelope,
) {
  const node = c.createGain();
  node.connect(out);
  node.gain.setValueAtTime(SILENCE, at);
  node.gain.exponentialRampToValueAtTime(peak, at + attack);
  node.gain.setValueAtTime(peak, at + attack + hold);
  node.gain.exponentialRampToValueAtTime(SILENCE, at + attack + hold + dur);
  return { node, end: at + attack + hold + dur };
}

function filter(c: BaseAudioContext, out: AudioNode, type: BiquadFilterType, f: number, q = 0.7) {
  const node = c.createBiquadFilter();
  node.type = type;
  node.frequency.value = f;
  node.Q.value = q;
  node.connect(out);
  return node;
}

function tone(c: BaseAudioContext, out: AudioNode, at: number, options: Tone): void {
  const { f, to, type = 'sine', lowpass } = options;
  const { node, end } = envelope(c, out, at, options);
  const wave = c.createOscillator();
  wave.type = type;
  wave.frequency.setValueAtTime(f, at);
  if (to) wave.frequency.exponentialRampToValueAtTime(to, end);
  wave.connect(lowpass ? filter(c, node, 'lowpass', lowpass) : node);
  wave.start(at);
  wave.stop(end + 0.02);
}

function burst(c: BaseAudioContext, out: AudioNode, at: number, options: Burst): void {
  const { f, to, type = 'bandpass', q } = options;
  const { node, end } = envelope(c, out, at, options);
  const source = c.createBufferSource();
  source.buffer = noise(c);
  source.loop = true;
  const shape = filter(c, node, type, f, q);
  if (to) {
    shape.frequency.setValueAtTime(f, at);
    shape.frequency.exponentialRampToValueAtTime(to, end);
  }
  source.connect(shape);
  source.start(at, Math.random() * 2);
  source.stop(end + 0.02);
}

/** Frequency of a note, in semitones above D3. */
const note = (semitones: number) => 146.83 * 2 ** (semitones / 12);

function brass(
  c: BaseAudioContext,
  out: AudioNode,
  at: number,
  notes: number[],
  dur: number,
  peak: number,
): void {
  for (const semitones of notes) {
    for (const cents of [-6, 5]) {
      const { node, end } = envelope(c, out, at, {
        peak: peak / notes.length,
        attack: 0.03,
        hold: dur,
        dur: 0.25,
      });
      const shape = filter(c, node, 'lowpass', 500, 1);
      shape.frequency.setValueAtTime(500, at);
      shape.frequency.exponentialRampToValueAtTime(3200, at + 0.09);
      shape.frequency.exponentialRampToValueAtTime(1500, at + dur + 0.2);
      const wave = c.createOscillator();
      wave.type = 'sawtooth';
      wave.frequency.value = note(semitones);
      wave.detune.value = cents;
      wave.connect(shape);
      wave.start(at);
      wave.stop(end + 0.07);
    }
  }
}

const thud: Draw = (c, o, t) => {
  tone(c, o, t, { f: 150, to: 48, dur: 0.2, peak: 0.9 });
  burst(c, o, t, { type: 'lowpass', f: 900, dur: 0.07, peak: 0.4 });
};

/** Sounds that play once. */
export const SHOTS = {
  thud,
  magnet: (c, o, t) => {
    burst(c, o, t, { type: 'highpass', f: 2600, dur: 0.03, peak: 0.22 });
    tone(c, o, t, { f: 620 + Math.random() * 260, to: 380, dur: 0.05, peak: 0.2 });
  },
  door: (c, o, t) => {
    tone(c, o, t, { f: 95, to: 42, dur: 0.35, peak: 0.8 });
    burst(c, o, t, { type: 'lowpass', f: 1600, to: 250, dur: 0.9, attack: 0.05, peak: 0.3 });
  },
  whoosh: (c, o, t) =>
    burst(c, o, t, { f: 350, to: 2200, q: 1.2, attack: 0.3, dur: 0.35, peak: 1.6 }),
  /** One for each finalist: `variant` goes up with them. */
  sting: (c, o, t, variant) => {
    for (const octave of [0, -12]) {
      const f = note([0, 3, 5, 6][variant % 4] + octave);
      tone(c, o, t, { f, type: 'sawtooth', lowpass: 900, dur: 0.9, peak: 0.28 });
    }
  },
  blackout: (c, o, t) => {
    tone(c, o, t, { f: 240, to: 28, type: 'sawtooth', lowpass: 700, dur: 0.5, peak: 0.5 });
    tone(c, o, t, { f: 60, to: 30, dur: 0.6, peak: 0.8 });
  },
  light: (c, o, t) => {
    tone(c, o, t, { f: 85, to: 36, dur: 1.5, peak: 1 });
    burst(c, o, t, { type: 'highpass', f: 5200, dur: 2.2, peak: 0.4 });
  },
  clink: (c, o, t) => {
    tone(c, o, t, { f: 1850, dur: 0.5, peak: 0.16 });
    tone(c, o, t, { f: 2790, dur: 0.5, peak: 0.1 });
    tone(c, o, t, { f: 4310, dur: 0.5, peak: 0.06 });
  },
  plop: (c, o, t) => {
    tone(c, o, t, { f: 260, to: 880, dur: 0.09, peak: 0.6 });
    tone(c, o, t + 0.09, { f: 420, to: 1150, dur: 0.06, peak: 0.25 });
  },
  rise: (c, o, t) => {
    const slow = { attack: 0.9, dur: 0.4 };
    tone(c, o, t, { ...slow, f: 130, to: 760, type: 'sawtooth', lowpass: 1300, peak: 0.45 });
    tone(c, o, t, { ...slow, f: 65, to: 380, peak: 0.4 });
  },
  stamp: (c, o, t, variant) => {
    thud(c, o, t, variant);
    burst(c, o, t, { f: 1500, dur: 0.09, peak: 0.7 });
  },
  fanfare: (c, o, t) => {
    for (const at of [0, 0.14, 0.28]) brass(c, o, t + at, [0, 4, 7], 0.05, 0.75);
    brass(c, o, t + 0.44, [-12, 0, 4, 7, 12], 1.15, 1.2);
    tone(c, o, t + 0.44, { f: 73, to: 55, dur: 1, peak: 0.7 });
    burst(c, o, t + 0.44, { type: 'highpass', f: 6000, dur: 1.8, peak: 0.25 });
  },
  moo: (c, o, t) => {
    const voice = c.createGain();
    voice.connect(o);
    voice.gain.setValueAtTime(0, t);
    voice.gain.linearRampToValueAtTime(1.3, t + 0.18);
    voice.gain.setValueAtTime(1.3, t + 0.95);
    voice.gain.linearRampToValueAtTime(0, t + 1.5);

    const throat = c.createOscillator();
    throat.type = 'sawtooth';
    throat.frequency.setValueAtTime(98, t);
    throat.frequency.linearRampToValueAtTime(158, t + 0.45);
    throat.frequency.linearRampToValueAtTime(146, t + 0.95);
    throat.frequency.linearRampToValueAtTime(92, t + 1.5);

    // The mouth opens and closes: from "m" to "u".
    const mouth = filter(c, voice, 'bandpass', 230, 4);
    mouth.frequency.setValueAtTime(230, t);
    mouth.frequency.linearRampToValueAtTime(430, t + 0.45);
    mouth.frequency.linearRampToValueAtTime(280, t + 1.5);
    const nose = c.createGain();
    nose.gain.value = 0.35;
    nose.connect(voice);

    throat.connect(mouth);
    throat.connect(filter(c, nose, 'bandpass', 780, 6));
    throat.start(t);
    throat.stop(t + 1.55);
  },
} satisfies Record<string, Draw>;
export type Shot = keyof typeof SHOTS;

interface Track {
  seconds: number;
  /** To make them all sound equally loud. */
  trim: number;
  draw: (context: BaseAudioContext, out: AudioNode) => void;
}

/** Music and noises that repeat. What rings past the end must fold over the start. */
export const TRACKS = {
  /** The fridge. */
  hum: {
    seconds: 2,
    trim: 0.14,
    draw: (c, o) => {
      for (const [f, volume] of [
        [60, 0.3],
        [120, 0.16],
        [240, 0.05],
      ]) {
        const gain = c.createGain();
        gain.gain.value = volume;
        gain.connect(o);
        const wave = c.createOscillator();
        wave.frequency.value = f;
        wave.connect(gain);
        wave.start(0);
        wave.stop(2);
      }
    },
  },
  suspense: {
    seconds: 10,
    trim: 2.4,
    draw: (c, o) => {
      const bars = [
        [-12, -12, -12, -12, -12, -12, -9, -10],
        [-12, -12, -12, -12, -12, -12, -9, -10],
        [-16, -16, -16, -16, -16, -16, -14, -16],
        [-17, -17, -17, -17, -17, -17, -13, -17],
      ];
      bars.flat().forEach((semitones, i) => {
        const at = i * 0.3125;
        const weak = i % 2 === 1;
        tone(c, o, at, {
          f: note(semitones),
          type: 'sawtooth',
          lowpass: weak ? 420 : 620,
          dur: 0.24,
          peak: weak ? 0.3 : 0.45,
        });
        if (!weak) {
          burst(c, o, at, { type: 'highpass', f: 6500, dur: 0.025, peak: i % 4 ? 0.12 : 0.2 });
        }
      });
    },
  },
  strings: {
    seconds: 10,
    trim: 1.6,
    draw: (c, o) => {
      const chords = [
        [12, 15, 19],
        [12, 15, 20],
        [12, 17, 20],
        [11, 14, 19],
      ];
      chords.forEach((chord, bar) => {
        for (let i = 0; i < 16; i++) {
          for (const semitones of chord) {
            tone(c, o, bar * 2.5 + i * 0.15625, {
              f: note(semitones) * (1 + (Math.random() - 0.5) * 0.006),
              type: 'sawtooth',
              lowpass: 1700,
              attack: 0.03,
              hold: 0.04,
              dur: 0.1,
              peak: i % 4 ? 0.1 : 0.15,
            });
          }
        }
      });
    },
  },
  /** The drums. */
  roll: {
    seconds: 2,
    trim: 2.2,
    draw: (c, o) => {
      for (let i = 0; i < 54; i++) {
        const at = (i * 2) / 54 + Math.random() * 0.006;
        const peak = (i % 2 ? 0.42 : 0.55) + Math.random() * 0.12;
        burst(c, o, at, { f: 2600, q: 0.5, dur: 0.075, attack: 0.002, peak });
        tone(c, o, at, { f: 205, to: 170, dur: 0.05, peak: peak * 0.5 });
      }
    },
  },
  pour: {
    seconds: 3,
    trim: 1.8,
    draw: (c, o) => {
      burst(c, o, 0, { f: 850, q: 0.6, attack: 0.3, hold: 2.4, dur: 0.6, peak: 0.35 });
      for (let i = 0; i < 46; i++) {
        const f = 220 + Math.random() * 520;
        const peak = 0.12 + Math.random() * 0.14;
        tone(c, o, Math.random() * 3, { f, to: f * 1.9, attack: 0.012, dur: 0.06, peak });
      }
    },
  },
  party: {
    seconds: 16 * 0.42,
    trim: 1.1,
    draw: (c, o) => {
      const beat = 0.42;
      for (let i = 0; i < 16; i++) {
        const at = i * beat;
        const fifth = i >= 4 && i < 12;
        const last = i % 4 === 3;
        // Maracas
        burst(c, o, at, { f: 6200, q: 0.8, attack: 0.02, dur: 0.13, peak: 0.24 });
        for (const part of [0.5, 0.75]) {
          burst(c, o, at + beat * part, { f: 7200, q: 0.8, dur: 0.045, peak: 0.2 });
        }
        // Bass
        const bass = (fifth ? -5 : 0) + (i % 2 ? -5 : -12) + (fifth && i % 2 ? 5 : 0);
        tone(c, o, at, { f: note(bass), type: 'triangle', dur: 0.32, peak: 0.6 });
        // Drum
        (last ? [0, 0.25, 0.5, 0.75] : [0, 0.5]).forEach((part, hit) =>
          tone(c, o, at + part * beat, {
            f: hit ? 210 : 125,
            to: hit ? 160 : 80,
            dur: 0.12,
            peak: hit ? 0.3 : 0.5,
          }),
        );
        // Melody
        (fifth ? [23, 26, 29, 26] : [24, 28, 31, 28]).slice(0, last ? 2 : 4).forEach((n, k) =>
          tone(c, o, at + (k * beat) / 4, {
            f: note(n),
            type: 'square',
            lowpass: 2600,
            attack: 0.01,
            hold: 0.05,
            dur: 0.05,
            peak: 0.11,
          }),
        );
      }
    },
  },
} satisfies Record<string, Track>;
export type TrackName = keyof typeof TRACKS;
