import { TestBed } from '@angular/core/testing';
import { MilkGlass } from './milk-glass';

/** Runs animation frames by hand. Angular asks for some too, so each one keeps its number. */
function fakeFrames() {
  const frames = new Map<number, FrameRequestCallback>();
  let id = 0;
  let now = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (which: number) => frames.delete(which));
  return {
    waiting: () => frames.size > 0,
    play: (seconds: number) => {
      for (const end = now + seconds * 1000; now < end; now += 1000 / 60) {
        const due = [...frames.values()];
        frames.clear();
        for (const callback of due) callback(now);
      }
    },
  };
}

async function render(level: number, reducedMotion = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: reducedMotion }));
  const fixture = TestBed.createComponent(MilkGlass);
  fixture.componentRef.setInput('level', level);
  await fixture.whenStable();
  const glass: HTMLElement = fixture.nativeElement;
  const shape = () => glass.querySelector('.milk')!.getAttribute('d')!;
  /** Average height of the milk's surface, in drawing units from the top. */
  const surface = () => {
    const points = [
      ...shape()
        .split('V')[0]
        .matchAll(/[\d.-]+ ([\d.-]+)/g),
    ].map((m) => +m[1]);
    return points.reduce((sum, y) => sum + y, 0) / points.length;
  };
  return { fixture, glass, shape, surface };
}

describe('MilkGlass', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fills up to its level and keeps moving gently', async () => {
    const frames = fakeFrames();
    const { shape, surface } = await render(0.5);
    frames.play(0.1);
    expect(surface()).toBeGreaterThan(250);
    frames.play(4);
    expect(surface()).toBeGreaterThan(150);
    expect(surface()).toBeLessThan(170);
    const before = shape();
    frames.play(0.2);
    expect(shape()).not.toBe(before);
  });

  it('rises when the level changes', async () => {
    const frames = fakeFrames();
    const { fixture, surface } = await render(0.25);
    frames.play(4);
    const before = surface();
    fixture.componentRef.setInput('level', 0.75);
    await fixture.whenStable();
    frames.play(4);
    expect(before - surface()).toBeGreaterThan(130);
  });

  it('shows still milk at its level to people who ask for less motion', async () => {
    const frames = fakeFrames();
    const { fixture, surface } = await render(0.5, true);
    expect(surface()).toBeCloseTo(160, -1);
    expect(frames.waiting()).toBe(false);
    fixture.componentRef.setInput('level', 1);
    await fixture.whenStable();
    expect(surface()).toBeLessThan(30);
  });

  it('stops when it leaves the screen', async () => {
    const frames = fakeFrames();
    const { fixture } = await render(0.5);
    expect(frames.waiting()).toBe(true);
    fixture.destroy();
    expect(frames.waiting()).toBe(false);
  });
});
