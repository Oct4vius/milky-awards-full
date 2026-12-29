const COLUMNS = 32;
const STEP = 1 / 120; // seconds; small enough for waves to cross less than one column per step
const LONGEST_FRAME = 0.1; // after a pause, such as a hidden tab, go on instead of catching up
const WAVE_SPEED = 290; // a full slosh takes about a second, like a big heavy glass
const DAMPING = 0.7; // how soon it calms down
const VISCOSITY = 160; // smooths small ripples first: milk, not water
const FASTEST = 40;

/**
 * The surface of a liquid between two walls, seen from the side: shallow water in one dimension.
 * It moves by passing liquid between neighbouring columns, so it never gains or loses any.
 */
export class Liquid {
  /** Distance between the walls, in the same units as the heights. */
  static readonly WIDTH = 160;

  /** Height of each column above (+) or below (-) the resting surface, from left to right. */
  readonly heights = new Float64Array(COLUMNS);

  private readonly gap = Liquid.WIDTH / COLUMNS;
  /** Flow to the right through each side of the columns. The walls, first and last, stay at 0. */
  private readonly flow = new Float64Array(COLUMNS + 1);
  private pending = 0;

  /** Moves time forward. `tilt` is the slope at which the surface would rest. */
  advance(seconds: number, tilt = 0): void {
    this.pending += Math.min(seconds, LONGEST_FRAME);
    for (; this.pending >= STEP; this.pending -= STEP) this.step(tilt);
  }

  /** Shoves the liquid sideways around a point: 0 is the left wall and 1 the right one. */
  push(at: number, strength: number): void {
    for (let i = 1; i < COLUMNS; i++) this.flow[i] += strength * near(at, i / COLUMNS);
  }

  /** Something falls in at a point and sinks the surface there. */
  drop(at: number, depth: number): void {
    const dent = this.heights.map((_, i) => depth * near(at, (i + 0.5) / COLUMNS));
    const displaced = dent.reduce((sum, part) => sum + part, 0) / COLUMNS;
    for (let i = 0; i < COLUMNS; i++) this.heights[i] += displaced - dent[i];
  }

  private step(tilt: number): void {
    const { flow, heights, gap } = this;
    const reach = (WAVE_SPEED * STEP) / gap;
    const spread = (VISCOSITY * STEP) / (gap * gap);

    let left = flow[0];
    for (let i = 1; i < COLUMNS; i++) {
      const own = flow[i];
      const downhill = tilt * gap - (heights[i] - heights[i - 1]);
      const next = own + reach * downhill + spread * (left - 2 * own + flow[i + 1]);
      flow[i] = Math.min(Math.max(next * (1 - DAMPING * STEP), -FASTEST), FASTEST);
      left = own;
    }
    for (let i = 0; i < COLUMNS; i++) heights[i] -= reach * (flow[i + 1] - flow[i]);
  }
}

/** 1 at the point itself, fading to 0 around it. */
function near(at: number, position: number): number {
  return Math.exp(-(((position - at) / 0.12) ** 2));
}

/** A smooth line through some points, without closing it. */
export function smoothLine(points: { x: number; y: number }[]): string {
  let path = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]];
    path += `Q${a.x.toFixed(1)} ${a.y.toFixed(1)} ${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`;
  }
  const last = points[points.length - 1];
  return `${path}L${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
}
