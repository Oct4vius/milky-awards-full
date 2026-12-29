import { Shot, SHOTS, TrackName, TRACKS } from './instruments';

/** How loud each track is, from 0 to 1. */
export type Levels = Partial<Record<TrackName, number>>;

interface Playing {
  volume: AudioParam;
  brightness: AudioParam;
  level: number;
}

const RATE = 44100;
const VOLUME = 0.8;
const HEADROOM = 0.68; // the limiter lets the first instant of a loud sound through
const NAMES = Object.keys(TRACKS) as TrackName[];

/** Plays the instruments. Without audio, or before `start`, it does nothing: the show goes on. */
export class Sound {
  private context: AudioContext | null = null;
  private out: GainNode | null = null;
  private muted = false;
  private readonly playing = new Map<TrackName, Playing>();
  private tracks: Promise<[TrackName, AudioBuffer][]> | null = null;

  /** Draws the music ahead, because it takes a moment. */
  prepare(): void {
    if (!globalThis.OfflineAudioContext) return;
    this.tracks ??= Promise.all(NAMES.map(async (name) => [name, await render(name)]));
    this.tracks.catch(() => undefined); // told in start()
  }

  /** Browsers only allow it right after the person presses something. */
  async start(): Promise<void> {
    if (this.context || !globalThis.AudioContext) return;
    this.prepare();
    const context = (this.context = new AudioContext());
    const out = (this.out = context.createGain());
    out.gain.value = this.muted ? 0 : VOLUME;
    const limit = context.createDynamicsCompressor();
    limit.threshold.value = -10;
    limit.ratio.value = 12;
    limit.attack.value = 0.002;
    const headroom = new GainNode(context, { gain: HEADROOM });
    out.connect(limit).connect(headroom).connect(context.destination);

    for (const [name, buffer] of (await this.tracks) ?? []) {
      if (context.state === 'closed') return;
      const source = new AudioBufferSourceNode(context, { buffer, loop: true });
      const shape = new BiquadFilterNode(context, { type: 'lowpass', frequency: 20000 });
      const volume = new GainNode(context, { gain: 0 });
      source.connect(shape).connect(volume).connect(out);
      source.start();
      this.playing.set(name, { volume: volume.gain, brightness: shape.frequency, level: 0 });
    }
  }

  /** Once. `variant` changes its note, if it has several. */
  play(name: Shot, variant = 0): void {
    if (!this.context || !this.out) return;
    SHOTS[name](this.context, this.out, this.context.currentTime + 0.005, variant);
  }

  /** Every track that is not in `levels` goes silent. */
  mix(levels: Levels): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const [name, track] of this.playing) {
      const level = levels[name] ?? 0;
      if (level === track.level) continue;
      track.level = level;
      track.volume.setTargetAtTime(level * TRACKS[name].trim, now, 0.025);
      // Drums sound brighter as they get closer.
      if (name === 'roll') track.brightness.setTargetAtTime(500 + 9000 * level ** 2, now, 0.03);
    }
  }

  toggle(): void {
    this.muted = !this.muted;
    if (!this.context || !this.out) return;
    this.out.gain.setTargetAtTime(this.muted ? 0 : VOLUME, this.context.currentTime, 0.02);
  }

  destroy(): void {
    void this.context?.close();
    this.context = null;
    this.playing.clear();
  }
}

/** Folds what rings past the end over the start, so that the loop has no gap. */
async function render(name: TrackName): Promise<AudioBuffer> {
  const { seconds, draw } = TRACKS[name];
  const length = Math.round(seconds * RATE);
  const context = new OfflineAudioContext(1, length * 2, RATE);
  draw(context, context.destination);
  const drawn = (await context.startRendering()).getChannelData(0);
  const loop = new AudioBuffer({ length, sampleRate: RATE, numberOfChannels: 1 });
  loop.copyToChannel(
    drawn.slice(0, length).map((value, i) => value + drawn[i + length]),
    0,
  );
  return loop;
}
