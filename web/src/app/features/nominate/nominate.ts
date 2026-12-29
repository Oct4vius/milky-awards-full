import { Component, computed, effect, inject, input } from '@angular/core';
import { NominationStep } from '../../data/models';
import { StepPage, StepPageTexts } from '../../shared/step-page';
import { ClipPicker } from './clip-picker';
import { NominateStore } from './nominate-store';
import { PersonPicker } from './person-picker';

const LIST = new Intl.ListFormat('es');

/** For example, "Luna y Mengana", or "«El susto» y «La caída»". Null if there are none. */
function answer({ kind, chosen_names }: NominationStep): string | null {
  if (!chosen_names.length) return null;
  return LIST.format(kind === 'person' ? chosen_names : chosen_names.map((it) => `«${it}»`));
}

/** Nominates category by category. Each choice is saved at once. */
@Component({
  selector: 'app-nominate',
  imports: [ClipPicker, PersonPicker, StepPage],
  providers: [NominateStore],
  host: { class: 'flex grow flex-col' },
  templateUrl: './nominate.html',
})
export class Nominate {
  private readonly store = inject(NominateStore);
  protected readonly choices = this.store.choices;

  /** The category on show, from the address. */
  readonly category = input<string | undefined>(undefined, { alias: 'categoria' });

  protected readonly texts = computed<StepPageTexts>(() => ({
    title: 'Nominados',
    notStarted: 'Todavía no empieza. Primero hay que escoger las categorías.',
    closed: this.choices.current()
      ? 'Cerrado. Se está contando.'
      : 'Ya cerró. Esto fue lo que nominaste.',
    allDone: 'Ya nominaste en todas.',
    unanswered: 'Sin nominar',
  }));

  protected readonly steps = computed(
    () =>
      this.choices.steps()?.map((step) => ({
        id: step.category_id,
        title: step.title,
        description: step.description,
        answer: answer(step),
      })) ?? null,
  );

  protected readonly view = computed(() => {
    const step = this.choices.steps()?.find((it) => it.category_id === this.category());
    const rules = this.store.rules();
    if (!step || !rules || !this.choices.open()) return null;
    return {
      step,
      rules,
      answer: answer(step),
      /** How many more can be chosen here. */
      left: rules.nominations_per_category - step.chosen_ids.length,
    };
  });

  constructor() {
    this.choices.reload();
    effect(() => {
      this.category();
      this.choices.forgetFailure();
    });
  }
}
