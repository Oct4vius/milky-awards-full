import { Spill } from './spill';

const FLOOR = 480;
const run = (spill: Spill, seconds: number, flow = 1, land = (_: number) => {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) spill.advance(1 / 60, flow, FLOOR, land);
};
const drops = (spill: Spill) =>
  Array.from({ length: spill.count }, (_, i) => ({ x: spill.x[i], y: spill.y[i] }));

describe('Spill', () => {
  it('stays in the glass until it flows', () => {
    const spill = new Spill();
    run(spill, 0.5, 0);
    expect(spill.count).toBe(0);
  });

  it('gives way on one side first', () => {
    const spill = new Spill();
    run(spill, 0.35);
    const right = drops(spill).filter(({ x }) => x > 100).length;
    expect(right).toBeGreaterThan(spill.count * 0.8);
  });

  it('runs down the outside: it never goes through the glass', () => {
    const spill = new Spill();
    for (let i = 0; i < 20; i++) {
      run(spill, 0.1);
      const inside = drops(spill).filter(({ x, y }) => y > 20 && y < 290 && x > 35 && x < 165);
      expect(inside).toEqual([]);
    }
    expect(Math.max(...drops(spill).map(({ y }) => y))).toBeGreaterThan(312);
  });

  it('tells where each drop lands, on both sides', () => {
    const spill = new Spill();
    const landed: number[] = [];
    run(spill, 2.5, 1, (x) => landed.push(x));
    expect(landed.some((x) => x < 100)).toBe(true);
    expect(landed.some((x) => x > 100)).toBe(true);
    expect(drops(spill).every(({ y }) => y < FLOOR)).toBe(true);
  });

  it('survives a long pause and a lot of milk', () => {
    const spill = new Spill();
    run(spill, 3);
    spill.advance(30, 1, FLOOR, () => {});
    expect(drops(spill).every(({ x, y }) => Number.isFinite(x + y))).toBe(true);
    expect(spill.outline()).toMatch(/^M.*Z$/);
  });

  it('starts over', () => {
    const spill = new Spill();
    run(spill, 1);
    spill.reset();
    expect(spill.count).toBe(0);
  });
});
