import { Field } from './outline';

const MOST = 600; // drops at once
const STEP = 1 / 120; // seconds
const REACH = 13; // how far each drop feels the others, in units of the glass
const GRAVITY = 1500;
const SPREAD = 0.07; // how soon it stops flying sideways
const REST = 2.1; // how crowded milk likes to be
const PUSH = 3200; // how hard it goes back to that
const APART = 9000; // and never closer than this
const THICK = 16; // milk is a bit thicker than water
const CLING = 48; // how far the glass attracts it
const SKIN = 14; // how far it slows it down
const RIM = 3;
const PAIRS = MOST * 24;
/** A grid of cells as big as the reach, to look for neighbours only in the ones around. */
const ACROSS = 60;
const DOWN = 70;
const BOTTOM = 312;
const CORNER = 14; // how round the bottom is

/** Where the outside of the glass is, at some height. */
const leftWall = (y: number) => 10 + 18 * Math.min(Math.max((y - 6) / 294, 0), 1);
const rightWall = (y: number) => 200 - leftWall(y);

/**
 * Milk that leaves a full glass: many small drops that push each other away and hold together
 * (Clavet, "Particle-based Viscoelastic Fluid Simulation"). They slide down the glass and fall.
 * It measures the same as the drawing of the glass: 200 wide, with the rim near 0.
 */
export class Spill {
  count = 0;
  readonly x = new Float32Array(MOST);
  readonly y = new Float32Array(MOST);
  /** 0 for the milk that runs down; the radius of a drop that splashes out on its own. */
  private readonly loose = new Float32Array(MOST);
  private readonly vx = new Float32Array(MOST);
  private readonly vy = new Float32Array(MOST);
  private readonly oldX = new Float32Array(MOST);
  private readonly oldY = new Float32Array(MOST);
  private readonly crowd = new Float32Array(MOST);
  private readonly close = new Float32Array(MOST);
  private readonly following = new Int16Array(MOST);
  /** Who is near whom: two drops and how near, from 0 to 1. */
  private readonly one = new Int16Array(PAIRS);
  private readonly other = new Int16Array(PAIRS);
  private readonly near = new Float32Array(PAIRS);
  private pairs = 0;
  private readonly cells = new Int16Array(ACROSS * DOWN);
  private pending = 0;
  private waiting = 0;
  private age = 0;

  private readonly field = new Field(-130, -80, 460, 640, 5);
  private readonly glass: Float32Array;

  constructor() {
    this.glass = this.field.amounts.map((_, i) => {
      const { left, top, cell, columns } = this.field;
      const [x, y] = [left + (i % columns) * cell, top + Math.floor(i / columns) * cell];
      const side = Math.min(x - leftWall(y), rightWall(y) - x);
      const [inX, inY] = [CORNER - side, CORNER - (BOTTOM - y)];
      const corner = CORNER - Math.hypot(inX, inY);
      const depth = inX > 0 && inY > 0 ? corner : Math.min(side, y - RIM, BOTTOM - y);
      return Math.min(Math.max(0.5 + depth / 16, 0), 1);
    });
  }

  /** As before it spilled. */
  reset(): void {
    this.count = this.pending = this.waiting = this.age = 0;
  }

  /** `flow` is how much leaves, from 0 to 1. `floor` is where it lands; `land` hears each drop. */
  advance(seconds: number, flow: number, floor: number, land: (x: number) => void): void {
    this.pending += Math.min(seconds, 0.05);
    for (; this.pending >= STEP; this.pending -= STEP) this.step(flow, floor, land);
  }

  /** The outline of the glass and everything around it. */
  outline(): string {
    const { field } = this;
    field.amounts.set(this.glass);
    for (let i = 0; i < this.count; i++) {
      const loose = this.loose[i];
      field.add(this.x[i], this.y[i], loose || 15, loose ? 0.9 : 0.62);
    }
    return field.outline();
  }

  private pour(flow: number): void {
    this.age += STEP;
    this.waiting += flow * 500 * STEP;
    for (; this.waiting >= 1; this.waiting--) {
      if (this.count >= MOST) continue;
      // It gives way on one side first.
      const right = Math.random() < (this.age < 0.45 ? 0.97 : 0.66);
      const at = 2 + 30 * Math.random();
      const i = this.count++;
      this.x[i] = right ? 192 - at : 8 + at;
      const splashes = Math.random() < 0.03;
      this.loose[i] = splashes ? 15 + 10 * Math.random() : 0;
      this.y[i] = splashes ? -34 : RIM - 3 - 9 * Math.random();
      this.vx[i] =
        (right ? 1 : -1) * (splashes ? 60 + 150 * Math.random() : 25 + 45 * Math.random());
      this.vy[i] = splashes ? -200 - 220 * Math.random() : -25 - 35 * Math.random();
    }
  }

  private step(flow: number, floor: number, land: (x: number) => void): void {
    this.pour(flow);
    const { x, y, vx, vy, oldX, oldY } = this;
    for (let i = 0; i < this.count; i++) {
      vy[i] += GRAVITY * STEP;
      if (!this.loose[i]) vx[i] *= 1 - SPREAD;
    }
    this.meet();
    this.thicken();
    for (let i = 0; i < this.count; i++) {
      oldX[i] = x[i];
      oldY[i] = y[i];
      x[i] += vx[i] * STEP;
      y[i] += vy[i] * STEP;
    }
    this.relax();
    for (let i = 0; i < this.count; i++) {
      this.touchGlass(i);
      vx[i] = (x[i] - oldX[i]) / STEP;
      vy[i] = (y[i] - oldY[i]) / STEP;
    }
    for (let i = this.count - 1; i >= 0; i--) {
      if (y[i] < floor) continue;
      land(x[i]);
      const last = --this.count;
      for (const list of [x, y, vx, vy, this.loose]) list[i] = list[last];
    }
  }

  /** Finds who is near whom. */
  private meet(): void {
    const { x, y, following, cells, one, other } = this;
    cells.fill(-1);
    this.pairs = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.loose[i]) continue;
      const column = Math.min(Math.max(Math.floor(x[i] / REACH) + 22, 1), ACROSS - 2);
      const row = Math.min(Math.max(Math.floor(y[i] / REACH) + 20, 1), DOWN - 2);
      const cell = row * ACROSS + column;
      for (let down = -ACROSS; down <= ACROSS; down += ACROSS) {
        for (let side = -1; side <= 1; side++) {
          for (let j = cells[cell + down + side]; j >= 0; j = following[j]) {
            const [dx, dy] = [x[i] - x[j], y[i] - y[j]];
            if (dx * dx + dy * dy >= REACH * REACH || this.pairs >= PAIRS) continue;
            one[this.pairs] = i;
            other[this.pairs++] = j;
          }
        }
      }
      following[i] = cells[cell];
      cells[cell] = i;
    }
  }

  /** Neighbours end up moving together. */
  private thicken(): void {
    const { x, y, vx, vy, one, other } = this;
    for (let p = 0; p < this.pairs; p++) {
      const i = one[p];
      const j = other[p];
      const near = 1 - Math.sqrt((x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2) / REACH;
      const share = Math.min(THICK * near * STEP, 0.25);
      const dx = (vx[j] - vx[i]) * share;
      const dy = (vy[j] - vy[i]) * share;
      vx[i] += dx;
      vy[i] += dy;
      vx[j] -= dx;
      vy[j] -= dy;
    }
  }

  /** Too crowded, they push away; too few, they pull together. */
  private relax(): void {
    const { x, y, crowd, close, one, other, near } = this;
    crowd.fill(0);
    close.fill(0);
    for (let p = 0; p < this.pairs; p++) {
      const i = one[p];
      const j = other[p];
      const q = Math.max(0, 1 - Math.sqrt((x[i] - x[j]) ** 2 + (y[i] - y[j]) ** 2) / REACH);
      near[p] = q;
      crowd[i] += q * q;
      crowd[j] += q * q;
      close[i] += q * q * q;
      close[j] += q * q * q;
    }
    for (let p = 0; p < this.pairs; p++) {
      const q = near[p];
      if (!q) continue;
      const i = one[p];
      const j = other[p];
      const dx = x[j] - x[i];
      const dy = y[j] - y[i];
      const distance = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const pressure = PUSH * (crowd[i] + crowd[j] - 2 * REST) * q;
      const push = pressure + APART * (close[i] + close[j]) * q * q;
      const move = Math.min(Math.max((push * STEP * STEP) / 2, -0.4), 1.5) / distance;
      x[i] -= dx * move;
      y[i] -= dy * move;
      x[j] += dx * move;
      y[j] += dy * move;
    }
  }

  /** It cannot enter the full glass, and it clings to its sides. */
  private touchGlass(i: number): void {
    const { x, y, oldX, oldY } = this;
    if (y[i] > BOTTOM) return;
    const right = x[i] > 100;
    const out = right ? x[i] - rightWall(y[i]) : leftWall(y[i]) - x[i];
    const sign = right ? 1 : -1;
    if (out < 0 && y[i] > RIM) {
      if (y[i] - RIM < -out) y[i] = RIM;
      else x[i] -= sign * out;
    }
    if (y[i] <= RIM || this.loose[i]) return;
    if (out < CLING) {
      const gap = Math.max(out, 0);
      x[i] -= sign * gap * 0.075;
      const drag = 0.017 * Math.max(0, 1 - gap / SKIN);
      oldY[i] += (y[i] - oldY[i]) * drag;
      oldX[i] += (x[i] - oldX[i]) * drag;
    }
  }
}
