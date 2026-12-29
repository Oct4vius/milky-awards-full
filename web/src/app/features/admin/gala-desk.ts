import { Component, computed, inject, linkedSignal, output, resource } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Action } from '../../core/action';
import { formatTime } from '../../core/time';
import { Award, GalaAdmin, GalaProgram } from '../../data/gala';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';
import { GalaCheck } from './gala-check';
import { LoadState } from './load-state';

/** The last stage, behind the scenes: gets the night ready, and ends it. */
@Component({
  selector: 'app-gala-desk',
  imports: [ConfirmButton, GalaCheck, LoadState, Notice, RouterLink],
  host: { class: 'flex flex-col gap-10' },
  template: `
    @if (!night.hasValue()) {
      <app-load-state [error]="night.error()" (retry)="night.reload()" />
    } @else {
      <section class="flex flex-col gap-4">
        <h2 class="text-3xl">Orden de la noche</h2>
        @if (!started()) {
          <p class="max-w-[46ch]">
            Deja para el final el premio más esperado: es el único en el que la leche se bota de la
            nevera.
          </p>
        }
        <ol class="flex flex-col">
          @for (award of awards(); track award.id; let i = $index, last = $last) {
            <li class="flex items-center gap-3 border-t-2 border-spot/15 py-2 first:border-0">
              <span class="w-7 shrink-0 text-right font-display text-xl">{{ i + 1 }}</span>
              <span class="min-w-0 grow">
                <strong class="block font-semibold wrap-anywhere">{{ award.title }}</strong>
                @if (started()) {
                  <span class="text-faint">{{
                    award.revealedAt ? 'Revelado a las ' + time(award.revealedAt) : 'Sin revelar'
                  }}</span>
                } @else if (last) {
                  <span class="text-faint">De último</span>
                }
              </span>
              @if (!started()) {
                @for (move of moves; track move.by) {
                  <button
                    class="grid size-11 shrink-0 place-items-center rounded-full disabled:opacity-25"
                    type="button"
                    [attr.aria-label]="move.label + ' ' + award.title"
                    [disabled]="ordering.running() || !awards()[i + move.by]"
                    (click)="reorder(i, move.by)"
                  >
                    <svg
                      class="size-6"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="3"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path [attr.d]="move.icon" />
                    </svg>
                  </button>
                }
              }
            </li>
          }
        </ol>
        @if (ordering.error(); as message) {
          <app-notice>{{ message }}</app-notice>
        }
      </section>

      @if (!started()) {
        <app-gala-check [awards]="awards()" [videos]="night.value().videos" />
      }

      <section class="flex max-w-md flex-col items-start gap-4">
        <h2 class="text-3xl">{{ started() ? 'La gala va por ahí' : 'La hora de la verdad' }}</h2>
        @if (action.error(); as message) {
          <app-notice>{{ message }}</app-notice>
        }
        @if (!started()) {
          <app-confirm-button
            label="Empezar la gala"
            question="¿Seguro? El orden se queda así y la gala no se puede repetir."
            confirmLabel="Sí, empezar"
            [disabled]="action.running() || ordering.running()"
            (confirmed)="start()"
          />
        } @else {
          <a class="btn" routerLink="/gala">Seguir con la gala</a>
          @if (allRevealed()) {
            <p>Ya salieron todos. Al terminar, el grupo ve los ganadores en la web.</p>
            <app-confirm-button
              label="Terminar la gala"
              question="¿Seguro? Se acaban los premios de este año y no se puede volver atrás."
              confirmLabel="Sí, terminar"
              [disabled]="action.running()"
              (confirmed)="finish()"
            />
          }
        }
      </section>
    }
  `,
})
export class GalaDesk {
  private readonly program = inject(GalaProgram);
  private readonly admin = inject(GalaAdmin);
  private readonly router = inject(Router);

  readonly closed = output<void>();

  protected readonly night = resource({
    loader: async () => {
      const [awards, videos, position] = await Promise.all([
        this.program.awards(),
        this.program.videos(),
        this.program.position(),
      ]);
      return { awards, videos, position };
    },
  });
  /** In the order on screen, which changes before it is saved. */
  protected readonly awards = linkedSignal<Award[]>(() =>
    this.night.hasValue() ? this.night.value().awards : [],
  );
  protected readonly started = computed(
    () => this.night.hasValue() && !!this.night.value().position,
  );
  protected readonly allRevealed = computed(() =>
    this.awards().every(({ revealedAt }) => revealedAt),
  );

  protected readonly ordering = new Action();
  protected readonly action = new Action();
  protected readonly time = formatTime;
  protected readonly moves = [
    { by: -1, label: 'Subir', icon: 'M6 15l6-6 6 6' },
    { by: 1, label: 'Bajar', icon: 'M6 9l6 6 6-6' },
  ];

  protected async reorder(from: number, by: number): Promise<void> {
    const before = this.awards();
    const after = [...before];
    [after[from], after[from + by]] = [after[from + by], after[from]];
    this.awards.set(after);
    const saved = await this.ordering.run(() => this.admin.order(after.map(({ id }) => id)));
    if (!saved) this.awards.set(before);
  }

  protected async start(): Promise<void> {
    if (!(await this.action.run(() => this.admin.start()))) return;
    this.night.reload();
    await this.router.navigateByUrl('/gala');
  }

  protected async finish(): Promise<void> {
    if (await this.action.run(() => this.admin.finish())) this.closed.emit();
  }
}
