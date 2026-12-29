import { Component, computed, inject, linkedSignal, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { errorMessage } from '../../core/error-messages';
import { STAGES } from '../../core/stages';
import { formatDate, timeLeft } from '../../core/time';
import { WinnersReader } from '../../data/gala';
import { ProgressReader } from '../../data/nominations';
import { MilkBar } from '../../shared/milk-bar';
import { MilkGlass } from '../../shared/milk-glass';
import { Notice } from '../../shared/notice';
import { AwardList } from '../winners/award-list';
import { StageVideo } from './stage-video';

/** Where a stage is, compared to the real one. */
function moment(position: number, current: number): 'past' | 'now' | 'next' {
  if (position === current) return 'now';
  return position < current ? 'past' : 'next';
}

@Component({
  selector: 'app-home',
  imports: [AwardList, MilkBar, MilkGlass, Notice, RouterLink, StageVideo],
  host: { class: 'flex grow flex-col' },
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly store = inject(EditionStore);

  private readonly progressReader = inject(ProgressReader);

  /** How much of the real stage is done. If it does not load, the page is fine without it. */
  protected readonly progress = resource({
    params: () => {
      const current = this.store.current();
      return current?.open && current.stage.hasSteps ? current.stage.id : undefined;
    },
    loader: () => this.progressReader.mine(),
  });

  private readonly winnersReader = inject(WinnersReader);

  /** The last gala. If it does not load, the page is fine without it. */
  private readonly winners = resource({ loader: () => this.winnersReader.list() });
  protected readonly lastGala = computed(() =>
    this.winners.hasValue() ? this.winners.value()[0] : undefined,
  );
  protected readonly loadingWinners = computed(() => this.winners.isLoading());

  protected readonly error = computed(() => {
    const error = this.store.error();
    return error ? errorMessage(error) : null;
  });

  /** The stage on show. People can look at any; it goes back to the real one when that changes. */
  protected readonly shown = linkedSignal(() => this.store.current()?.stage.id);

  protected readonly view = computed(() => {
    const current = this.store.current();
    if (!current) return null;

    const { closesAt, msLeft, open } = current;
    const index = STAGES.findIndex((stage) => stage.id === this.shown());
    return {
      ...STAGES[index],
      when: moment(index, current.index),
      open,
      left: timeLeft(msLeft),
      closesOn: closesAt && formatDate(closesAt),
      level: (index + 1) / STAGES.length,
      steps: STAGES.map((step, position) => ({
        id: step.id,
        title: step.title,
        when: moment(position, current.index),
        shown: position === index,
      })),
    };
  });

  constructor() {
    void this.store.reload();
  }
}
