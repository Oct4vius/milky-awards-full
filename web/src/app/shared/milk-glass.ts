import {
  afterRenderEffect,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { Liquid } from './liquid';
import { prefersReducedMotion } from './reduced-motion';

/** The drawing is 200 wide and 320 high. */
const RIM = 6;
const TOP = 14;
const BOTTOM = 306;
const EMPTY = 330;

/** A glass of milk filled up to `level`, from 0 to 1. Decorative: always say the same in text. */
@Component({
  selector: 'app-milk-glass',
  host: {
    class: 'block',
    'aria-hidden': 'true',
    '(pointermove)': 'stir($event)',
    '(pointerdown)': 'splash($event)',
  },
  template: `
    <svg viewBox="0 0 200 320" class="h-full w-full overflow-visible">
      <defs>
        <clipPath id="glass-inside">
          <path d="M14 6 32 300q1 10 12 10h112q11 0 12-10L186 6Z" />
        </clipPath>
      </defs>
      <g clip-path="url(#glass-inside)">
        <path #back class="fill-hide" />
        <path #front class="milk fill-milk" />
      </g>
      <path
        d="M14 6 32 300q1 10 12 10h112q11 0 12-10L186 6"
        fill="none"
        stroke="currentColor"
        stroke-width="7"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  `,
})
export class MilkGlass {
  readonly level = input.required<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly front = viewChild.required<ElementRef<SVGPathElement>>('front');
  private readonly back = viewChild.required<ElementRef<SVGPathElement>>('back');
  private readonly still = prefersReducedMotion();

  private readonly liquid = new Liquid();
  private target = EMPTY;
  /** Where the resting surface is now, and how fast it moves, while the glass fills up. */
  private surface = EMPTY;
  private speed = 0;
  private frame = 0;
  private last = 0;

  constructor() {
    afterRenderEffect({
      write: () => {
        this.target = BOTTOM - (BOTTOM - TOP) * Math.min(Math.max(this.level(), 0), 1);
        if (this.still) {
          this.surface = this.target;
          this.draw();
        } else {
          this.frame ||= requestAnimationFrame(this.move);
        }
      },
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }

  protected stir(event: PointerEvent): void {
    const shove = (event.movementX / this.host.clientWidth) * 90;
    this.liquid.push(this.positionOf(event), Math.min(Math.max(shove, -14), 14));
  }

  protected splash(event: PointerEvent): void {
    this.liquid.drop(this.positionOf(event), 24);
  }

  // Every frame goes straight to the drawing, so that Angular does not check the page 60 times a
  // second.
  private readonly move = (now: number): void => {
    const seconds = Math.min((now - (this.last || now)) / 1000, 0.05);
    this.last = now;

    this.speed += (16 * (this.target - this.surface) - 8 * this.speed) * seconds;
    this.surface += this.speed * seconds;
    if (Math.abs(this.speed) > 20) {
      this.liquid.drop(0.35 + Math.random() * 0.3, Math.abs(this.speed) / 250);
    }

    // Two slow rhythms that never match, like a hand that holds the glass.
    const time = now / 1000;
    this.liquid.advance(seconds, 0.06 * Math.sin(2.1 * time) + 0.04 * Math.sin(3.4 * time));
    this.draw();
    this.frame = requestAnimationFrame(this.move);
  };

  private draw(): void {
    const { heights } = this.liquid;
    this.front().nativeElement.setAttribute('d', this.shape(heights));
    // The far edge of the surface: it leans the other way, so the milk looks round.
    const far = heights.map((height) => 5 - height * 0.5);
    this.back().nativeElement.setAttribute('d', this.shape(far));
  }

  /** A smooth line through the top of every column, closed below the bottom of the glass. */
  private shape(heights: Float64Array): string {
    const room = this.surface - RIM;
    const wall = 14 + ((this.surface - RIM) * 18) / 294;
    const gap = (200 - 2 * wall) / (heights.length - 1);
    const points = Array.from(heights, (height, i) => ({
      x: wall + i * gap,
      // Close to the rim it flattens instead of spilling.
      y: this.surface - (height > 0 ? room * Math.tanh(height / room) : height),
    }));

    let path = `M0 ${points[0].y.toFixed(1)}`;
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = [points[i], points[i + 1]];
      path += `Q${a.x.toFixed(1)} ${a.y.toFixed(1)} ${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}`;
    }
    return `${path}L200 ${points[points.length - 1].y.toFixed(1)}V340H0Z`;
  }

  private positionOf(event: PointerEvent): number {
    const { left, width } = this.host.getBoundingClientRect();
    return (event.clientX - left) / width;
  }
}
