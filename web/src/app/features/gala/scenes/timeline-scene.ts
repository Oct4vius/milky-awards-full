import { gsap } from 'gsap';
import { Finalist } from '../../../data/models';
import { ClipLibrary } from '../clip-library';
import { Act } from '../running-order';
import { Scene } from '../show';
import { Shot, TrackName } from '../sound/instruments';
import { Levels, Sound } from '../sound/sound';
import { h } from './dom';

export const IN_OUT = 'power3.inOut';
const ENTRANCE = 0.5; // seconds

/** What every scene can use. */
export interface Backstage {
  host: HTMLElement;
  /** The whole night, for the closing. */
  acts: Act[];
  /** Winners already revealed, by award. */
  winners: ReadonlyMap<string, Finalist[]>;
  sound: Sound;
  clips: ClipLibrary;
  /** This person asked for less motion: every step appears finished. */
  still: boolean;
}

/**
 * A scene drawn on one timeline, where each step ends at a known moment. Whoever builds it adds the
 * steps in order; `t` is where the new one starts.
 */
export class TimelineScene implements Scene {
  readonly root = h('div', { class: 'absolute inset-0 overflow-hidden bg-spot text-milk' });
  readonly timeline = gsap.timeline({
    paused: true,
    defaults: { ease: 'expo.out', duration: 0.9 },
  });
  /** Loudness of the music. Steps animate it like anything else. */
  readonly levels: Record<TrackName, number> = {
    hum: 0,
    suspense: 0,
    strings: 0,
    roll: 0,
    pour: 0,
    party: 0,
  };

  private readonly ends: number[] = [];
  private readonly ticks: gsap.TickerCallback[] = [];
  /** What is on top of the scene only during one step. Each returns how to take it away. */
  private readonly overlays = new Map<number, () => () => void>();
  private removeOverlay: (() => void) | null = null;
  private reveal: ((winners: Finalist[]) => void) | null = null;
  private moving: gsap.core.Tween | null = null;
  private entrance: gsap.core.Tween | null = null;
  private skipping = false;
  /** The scene before, which stays behind until this one covers it. */
  private readonly before: Element[];

  constructor(readonly backstage: Backstage) {
    this.before = [...backstage.host.children];
    backstage.host.append(this.root);
    this.frame(() => backstage.sound.mix(this.removeOverlay ? {} : this.heard(this.levels)));
  }

  // Building ---------------------------------------------------------------------------

  get steps(): number {
    return this.ends.length;
  }

  step(build: (t: number) => void): void {
    // A gap between steps, so that nothing of the next one shows at the end of this one.
    build(this.timeline.duration() + 0.01);
    this.timeline.to({}, { duration: 0.01 });
    this.ends.push(this.timeline.duration());
  }

  /** A step with something on top of the scene, such as a clip. */
  overlay(show: () => () => void): void {
    this.overlays.set(this.ends.length, show);
    this.step(() => undefined);
  }

  /** How to build the last step once the winners are known. */
  onReveal(build: (winners: Finalist[]) => void): void {
    this.reveal = build;
  }

  /** Runs on every frame while the scene is on. */
  frame(draw: (time: number, seconds: number) => void): void {
    const tick: gsap.TickerCallback = (time, delta) => draw(time, Math.min(delta / 1000, 0.05));
    this.ticks.push(tick);
    gsap.ticker.add(tick);
    draw(gsap.ticker.time, 0);
  }

  sound(at: number, name: Shot, variant = 0): void {
    this.timeline.call(() => this.hit(name, variant), undefined, at);
  }

  music(levels: Levels, at: number, duration: number, ease = 'none'): void {
    this.timeline.to(this.levels, { ...levels, duration, ease }, at);
  }

  /** The last word on the volume of each track, for effects such as a light that fails. */
  heard: (levels: Levels) => Levels = (levels) => levels;

  // Presenting -------------------------------------------------------------------------

  get running(): boolean {
    return [this.moving, this.entrance].some((tween) => tween && tween.progress() < 1);
  }

  addReveal(winners: Finalist[]): void {
    this.reveal?.(winners);
  }

  play(step: number): void {
    if (this.backstage.still) return this.settle(step);
    this.changeOverlay(step);
    const covers = step === 0 && this.before.length > 0;
    this.moving = this.timeline.tweenTo(this.ends[step], { delay: covers ? ENTRANCE * 0.8 : 0 });
    if (!covers) return;
    this.hit('whoosh');
    this.entrance = gsap.fromTo(
      this.root,
      { yPercent: 100 },
      { yPercent: 0, duration: ENTRANCE, ease: IN_OUT, onComplete: () => this.uncover() },
    );
  }

  settle(step: number): void {
    this.moving?.kill();
    this.moving = null;
    this.entrance?.progress(1);
    this.uncover();
    this.changeOverlay(step);
    this.timeline.time(this.ends[step], true);
  }

  finish(): void {
    this.skipping = true; // or every sound left would play at once
    this.entrance?.progress(1);
    this.moving?.progress(1);
    this.skipping = false;
  }

  /** Stops everything. The drawing stays until the next scene covers it. */
  destroy(): void {
    for (const tick of this.ticks) gsap.ticker.remove(tick);
    this.changeOverlay(-1);
    this.entrance?.kill();
    this.moving?.kill();
    this.timeline.kill();
    this.uncover();
    this.backstage.sound.mix({});
  }

  private hit(name: Shot, variant = 0): void {
    if (!this.skipping) this.backstage.sound.play(name, variant);
  }

  private uncover(): void {
    for (const scene of this.before.splice(0)) scene.remove();
  }

  private changeOverlay(step: number): void {
    this.removeOverlay?.();
    this.removeOverlay = this.overlays.get(step)?.() ?? null;
  }
}
