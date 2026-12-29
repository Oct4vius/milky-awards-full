export const WIDTH = 1920;
export const HEIGHT = 1080;

const ONE_ROW = 5;
const MARGIN = 40;

/** Room for one finalist: the middle of it, its row and how wide it is. */
export interface Place {
  x: number;
  row: number;
  width: number;
}

/** One row up to five and two from there, centred. No place is wider than `widest`. */
export function places(count: number, widest: number): Place[] {
  const columns = count <= ONE_ROW ? count : Math.ceil(count / 2);
  const width = Math.min(widest, (WIDTH - 2 * MARGIN) / columns);
  return Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    return { x: WIDTH / 2 + ((i % columns) - (inRow - 1) / 2) * width, row, width };
  });
}
