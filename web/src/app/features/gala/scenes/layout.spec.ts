import { places } from './layout';

describe('places', () => {
  it('keeps up to five in one row, centred', () => {
    expect(places(1, 460)).toEqual([{ x: 960, row: 0, width: 460 }]);
    expect(places(4, 460).map(({ x }) => x)).toEqual([270, 730, 1190, 1650]);
    expect(places(5, 460).every(({ row }) => row === 0)).toBe(true);
  });

  it('uses two rows from six on, with the short one centred', () => {
    const seven = places(7, 460);
    expect(seven.map(({ row }) => row)).toEqual([0, 0, 0, 0, 1, 1, 1]);
    expect((seven[4].x + seven[6].x) / 2).toBe(960);
  });

  it('never leaves anyone out of the screen', () => {
    for (let count = 1; count <= 16; count++) {
      for (const { x, width } of places(count, 560)) {
        expect(x - width / 2).toBeGreaterThan(-0.01);
        expect(x + width / 2).toBeLessThan(1920.01);
      }
    }
  });
});
