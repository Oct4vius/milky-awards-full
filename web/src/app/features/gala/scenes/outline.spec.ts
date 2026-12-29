import { Field } from './outline';

const field = () => new Field(0, 0, 200, 100, 5);
const shapes = (path: string) => path.split('M').length - 1;
const numbers = (path: string) => (path.match(/-?[\d.]+/g) ?? []).map(Number);

describe('Field', () => {
  it('has no outline while it is empty', () => {
    expect(field().outline()).toBe('');
  });

  it('draws a closed line around a drop, where the drop is', () => {
    const milk = field();
    milk.add(100, 50, 25, 1);
    const path = milk.outline();
    expect(shapes(path)).toBe(1);
    expect(path.endsWith('Z')).toBe(true);
    const across = numbers(path).filter((_, i) => i % 2 === 0);
    expect(Math.min(...across)).toBeGreaterThan(75);
    expect(Math.max(...across)).toBeLessThan(125);
    expect((Math.min(...across) + Math.max(...across)) / 2).toBeCloseTo(100, 0);
  });

  it('joins two drops that come close and keeps apart two that do not', () => {
    const [together, apart] = [field(), field()];
    for (const [milk, second] of [
      [together, 115],
      [apart, 160],
    ] as const) {
      milk.add(90, 50, 25, 1);
      milk.add(second, 50, 25, 1);
    }
    expect(shapes(together.outline())).toBe(1);
    expect(shapes(apart.outline())).toBe(2);
  });

  it('closes at the edge what leaves the grid, and ignores what is outside', () => {
    const milk = field();
    milk.add(0, 50, 30, 1);
    milk.add(-500, 900, 30, 1);
    expect(shapes(milk.outline())).toBe(1);
    expect(Math.min(...numbers(milk.outline()))).toBeGreaterThanOrEqual(0);
  });
});
