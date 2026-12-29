import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  resource,
  signal,
} from '@angular/core';
import { Action } from '../../core/action';
import { STAGES } from '../../core/stages';
import { supportCount } from '../../core/support-count';
import { StageAdmin } from '../../data/editions';
import { CutLine } from '../../data/models';
import { ConfirmButton } from '../../shared/confirm-button';
import { DateField } from '../../shared/date-field';
import { Notice } from '../../shared/notice';
import { LoadState } from './load-state';

/** End of the first stage: who makes it, the tiebreak and the step to nominations. */
@Component({
  selector: 'app-cut',
  imports: [ConfirmButton, DateField, LoadState, Notice],
  host: { class: 'flex flex-col gap-10' },
  templateUrl: './cut.html',
})
export class Cut {
  private readonly stages = inject(StageAdmin);

  readonly open = input.required<boolean>();
  readonly closed = output<void>();

  protected readonly nextStage = STAGES[1].title;
  protected readonly action = new Action();
  protected readonly closesAt = signal<Date | null>(null);

  /** Asked again when the stage closes, since that fixes the result. */
  protected readonly lines = resource({
    params: () => ({ open: this.open() }),
    loader: () => this.stages.previewCut(),
  });
  private readonly going = this.withOutcome('in');
  private readonly out = this.withOutcome('out');
  protected readonly tied = this.withOutcome('tied');
  protected readonly groups = computed(() =>
    [
      { title: 'Entran', lines: this.going() },
      { title: 'Se quedan fuera', lines: this.out() },
    ].filter((group) => group.lines.length),
  );
  /** Only what is still tied survives a new preview. */
  protected readonly chosen = linkedSignal<CutLine[], ReadonlySet<string>>({
    source: this.tied,
    computation: (tied, previous) =>
      new Set(tied.map((line) => line.category_id).filter((id) => previous?.value.has(id))),
  });
  /** How many of the tied ones still fit. */
  protected readonly places = computed(() =>
    this.lines.hasValue() ? (this.lines.value()[0]?.open_places ?? 0) : 0,
  );
  protected readonly ready = computed(
    () => !!this.closesAt() && this.chosen().size === this.places() && !this.action.running(),
  );

  protected supports({ origin, supports }: CutLine): string {
    return origin === 'required' ? 'Obligatoria' : supportCount(supports);
  }

  protected toggle(id: string): void {
    this.chosen.update((chosen) => {
      const next = new Set(chosen);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  protected async moveOn(): Promise<void> {
    const closesAt = this.closesAt();
    if (!closesAt) return;
    const work = () => this.stages.closeCategories([...this.chosen()], closesAt);
    if (await this.action.run(work)) this.closed.emit();
    else this.lines.reload(); // what was on screen may no longer be true
  }

  private withOutcome(outcome: CutLine['outcome']) {
    return computed(() =>
      this.lines.hasValue() ? this.lines.value().filter((line) => line.outcome === outcome) : [],
    );
  }
}
