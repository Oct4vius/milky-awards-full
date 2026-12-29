interface Point {
  x: number;
  y: number;
}

/**
 * A grid of amounts and the line around everything that reaches 0.5. Shapes that get close to each
 * other join on their own, like two drops do.
 */
export class Field {
  readonly columns: number;
  readonly rows: number;
  readonly amounts: Float32Array;

  constructor(
    readonly left: number,
    readonly top: number,
    width: number,
    height: number,
    readonly cell: number,
  ) {
    this.columns = Math.ceil(width / cell) + 1;
    this.rows = Math.ceil(height / cell) + 1;
    this.amounts = new Float32Array(this.columns * this.rows);
  }

  /** A round drop. On its own it is drawn a bit smaller than `radius`. */
  add(x: number, y: number, radius: number, amount: number): void {
    const { cell, columns, rows, amounts } = this;
    const [cx, cy, reach] = [(x - this.left) / cell, (y - this.top) / cell, radius / cell];
    const lastRow = Math.min(rows - 1, Math.floor(cy + reach));
    const lastColumn = Math.min(columns - 1, Math.floor(cx + reach));
    for (let row = Math.max(0, Math.ceil(cy - reach)); row <= lastRow; row++) {
      for (let column = Math.max(0, Math.ceil(cx - reach)); column <= lastColumn; column++) {
        const far = ((column - cx) ** 2 + (row - cy) ** 2) / (reach * reach);
        if (far < 1) amounts[row * columns + column] += amount * (1 - far) ** 2;
      }
    }
  }

  /** The outline as an SVG path. What touches the edge of the grid is closed there. */
  outline(): string {
    const { columns, rows, amounts, cell } = this;
    const inside = (column: number, row: number) => {
      const edge = column <= 0 || row <= 0 || column >= columns - 1 || row >= rows - 1;
      return edge ? 0 : amounts[row * columns + column];
    };
    // The line crosses sides of cells. Each crossing leads to the next, with the milk on one hand.
    const next = new Map<number, number>();
    const places = new Map<number, Point>();
    const across = (column: number, row: number, down: boolean): number => {
      const key = (row * columns + column) * 2 + (down ? 1 : 0);
      if (!places.has(key)) {
        const a = inside(column, row);
        const b = down ? inside(column, row + 1) : inside(column + 1, row);
        const part = (0.5 - a) / (b - a);
        places.set(key, {
          x: this.left + (column + (down ? 0 : part)) * cell,
          y: this.top + (row + (down ? part : 0)) * cell,
        });
      }
      return key;
    };
    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const corners =
          (inside(column, row) >= 0.5 ? 1 : 0) |
          (inside(column + 1, row) >= 0.5 ? 2 : 0) |
          (inside(column + 1, row + 1) >= 0.5 ? 4 : 0) |
          (inside(column, row + 1) >= 0.5 ? 8 : 0);
        if (!corners || corners === 15) continue;
        const sides = [
          () => across(column, row, false),
          () => across(column + 1, row, true),
          () => across(column, row + 1, false),
          () => across(column, row, true),
        ];
        for (const [from, to] of STEPS[corners]) next.set(sides[from](), sides[to]());
      }
    }
    let path = '';
    for (const start of next.keys()) {
      const loop: Point[] = [];
      for (let at: number | undefined = start; at !== undefined && next.has(at);) {
        loop.push(places.get(at)!);
        const to: number = next.get(at)!;
        next.delete(at);
        at = to;
      }
      if (loop.length > 2) path += closed(loop);
    }
    return path;
  }
}

/** For each mix of full corners, which sides of a cell the line joins: top, right, bottom, left. */
const STEPS: [number, number][][] = [
  [],
  [[3, 0]],
  [[0, 1]],
  [[3, 1]],
  [[1, 2]],
  [
    [3, 0],
    [1, 2],
  ],
  [[0, 2]],
  [[3, 2]],
  [[2, 3]],
  [[2, 0]],
  [
    [0, 1],
    [2, 3],
  ],
  [[2, 1]],
  [[1, 3]],
  [[1, 0]],
  [[0, 3]],
  [],
];

/** A round line through the middles of the sides. */
function closed(points: Point[]): string {
  const middle = (i: number) => {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    return `${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`;
  };
  let path = `M${middle(points.length - 1)}`;
  points.forEach(({ x, y }, i) => (path += `Q${x.toFixed(1)} ${y.toFixed(1)} ${middle(i)}`));
  return `${path}Z`;
}
