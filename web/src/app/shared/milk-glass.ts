import { Component, computed, input } from '@angular/core';

const TOP = 14;
const BOTTOM = 306;

/** A glass of milk filled up to `level`, from 0 to 1. Decorative: always say the same in text. */
@Component({
  selector: 'app-milk-glass',
  host: { class: 'block', 'aria-hidden': 'true' },
  styles: `
    .milk {
      transform: translateY(var(--surface));
      animation: pour 900ms var(--ease-in-out);
    }
    @keyframes pour {
      from {
        transform: translateY(320px);
      }
    }
  `,
  template: `
    <svg viewBox="0 0 200 320" class="h-full w-full overflow-visible">
      <defs>
        <clipPath id="glass-inside">
          <path d="M14 6 32 300q1 10 12 10h112q11 0 12-10L186 6Z" />
        </clipPath>
      </defs>
      <g clip-path="url(#glass-inside)">
        <path
          class="milk fill-milk"
          [style.--surface]="surface()"
          d="M0 0q25-9 50 0t50 0 50 0 50 0v320H0Z"
        />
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

  protected readonly surface = computed(() => {
    const level = Math.min(Math.max(this.level(), 0), 1);
    return `${BOTTOM - (BOTTOM - TOP) * level}px`;
  });
}
