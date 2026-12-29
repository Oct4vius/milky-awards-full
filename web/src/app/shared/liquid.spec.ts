import { Liquid } from './liquid';

const volume = (liquid: Liquid) => liquid.heights.reduce((sum, height) => sum + height, 0);
const roughness = (liquid: Liquid) => Math.max(...liquid.heights.map(Math.abs));
const run = (liquid: Liquid, seconds: number, tilt = 0) => {
  for (let t = 0; t < seconds; t += 1 / 60) liquid.advance(1 / 60, tilt);
};

describe('Liquid', () => {
  it('is flat until something moves it', () => {
    const liquid = new Liquid();
    run(liquid, 1);
    expect(roughness(liquid)).toBe(0);
  });

  it('sinks where something falls, then the wave reaches the walls', () => {
    const liquid = new Liquid();
    liquid.drop(0.5, 10);
    const middle = liquid.heights.length / 2;
    expect(liquid.heights[middle]).toBeLessThan(0);
    run(liquid, 0.3);
    expect(Math.abs(liquid.heights[0])).toBeGreaterThan(0.1);
  });

  it('climbs the wall it is pushed towards and comes back', () => {
    const liquid = new Liquid();
    liquid.push(0.5, 1);
    run(liquid, 0.25);
    const right = liquid.heights.length - 1;
    expect(liquid.heights[right]).toBeGreaterThan(liquid.heights[0]);
    run(liquid, 0.55);
    expect(liquid.heights[right]).toBeLessThan(liquid.heights[0]);
  });

  it('rests at a slope while the glass is tilted', () => {
    const liquid = new Liquid();
    run(liquid, 15, 0.1);
    const { heights } = liquid;
    expect(heights[heights.length - 1] - heights[0]).toBeCloseTo(0.1 * Liquid.WIDTH, 0);
  });

  it('never gains or loses milk', () => {
    const liquid = new Liquid();
    liquid.drop(0.2, 12);
    liquid.push(0.9, 2);
    run(liquid, 3, 0.08);
    expect(volume(liquid)).toBeCloseTo(0, 6);
  });

  it('calms down on its own', () => {
    const liquid = new Liquid();
    liquid.drop(0.3, 12);
    run(liquid, 10);
    expect(roughness(liquid)).toBeLessThan(0.1); // drawing units: nothing the eye can see
  });

  it('calms down even after a frenzy with long pauses between frames', () => {
    const liquid = new Liquid();
    for (let i = 0; i < 200; i++) {
      liquid.push((i % 7) / 7, i % 2 ? 50 : -50);
      liquid.drop((i % 11) / 11, 50);
      liquid.advance(i % 20 ? 1 / 60 : 30, 0.1);
    }
    run(liquid, 20);
    expect(roughness(liquid)).toBeLessThan(0.5);
  });
});
