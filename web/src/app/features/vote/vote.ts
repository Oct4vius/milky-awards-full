import { Component, computed, effect, inject, input } from '@angular/core';
import { StepChoices } from '../../core/step-choices';
import { Ballot } from '../../data/models';
import { BallotReader, Voter } from '../../data/votes';
import { StepPage, StepPageTexts } from '../../shared/step-page';
import { FinalistPicker } from './finalist-picker';

/** For example, "Luna", or "«El susto»". Null without a vote. */
function answer({ kind, finalist_id, finalists }: Ballot): string | null {
  const name = finalists.find(({ id }) => id === finalist_id)?.name;
  if (!name) return null;
  return kind === 'person' ? name : `«${name}»`;
}

/** Votes category by category. Each vote is saved at once. */
@Component({
  selector: 'app-vote',
  imports: [FinalistPicker, StepPage],
  host: { class: 'flex grow flex-col' },
  template: `
    <app-step-page
      path="/votar"
      [texts]="texts()"
      [steps]="steps()"
      [current]="category()"
      [open]="choices.open()"
      [left]="choices.left()"
      [error]="choices.error()"
      [failure]="choices.failure()"
      (retry)="choices.reload()"
    >
      <p class="min-h-7 text-lg font-semibold wrap-anywhere" role="status" step-status>
        @if (ballot(); as ballot) {
          @if (answer(ballot); as answer) {
            Votaste por {{ answer }}.
          } @else {
            Tienes un solo voto. Escoge bien.
          }
        }
      </p>
      @if (ballot(); as ballot) {
        <!-- One picker per category, so that a video does not follow you to the next. -->
        @for (it of [ballot]; track it.category_id) {
          <app-finalist-picker [ballot]="it" [vote]="vote" />
        }
      }
    </app-step-page>
  `,
})
export class Vote {
  private readonly reader = inject(BallotReader);
  private readonly voter = inject(Voter);

  /** The category on show, from the address. */
  readonly category = input<string | undefined>(undefined, { alias: 'categoria' });

  protected readonly choices = new StepChoices<Ballot>('voting', () => this.reader.list());
  protected readonly answer = answer;

  protected readonly texts = computed<StepPageTexts>(() => ({
    title: 'Votación',
    notStarted: 'Todavía no empieza. Primero hay que cerrar los nominados.',
    closed: this.choices.current()
      ? 'Cerrado. Se está contando.'
      : 'Ya cerró. Esto fue lo que votaste.',
    allDone: 'Ya votaste en todas.',
    unanswered: 'Sin votar',
  }));

  protected readonly steps = computed(
    () =>
      this.choices.steps()?.map((ballot) => ({
        id: ballot.category_id,
        title: ballot.title,
        description: ballot.description,
        answer: answer(ballot),
      })) ?? null,
  );

  protected readonly ballot = computed(() =>
    this.choices.open()
      ? this.choices.steps()?.find((it) => it.category_id === this.category())
      : undefined,
  );

  /** Resolves when it is saved, or when the previous vote is back. */
  protected readonly vote = (category: string, finalist: string): Promise<void> =>
    this.choices.choose(
      category,
      (ballot) => ({ ...ballot, finalist_id: finalist }),
      () => this.voter.vote(finalist),
    );

  constructor() {
    this.choices.reload();
    effect(() => {
      this.category();
      this.choices.forgetFailure();
    });
  }
}
