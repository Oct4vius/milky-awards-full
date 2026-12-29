import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { errorMessage } from '../../core/error-messages';
import { STAGES } from '../../core/stages';
import { formatDate, timeLeft } from '../../core/time';
import { MilkGlass } from '../../shared/milk-glass';
import { Notice } from '../../shared/notice';
import { StageVideo } from './stage-video';

@Component({
  selector: 'app-home',
  imports: [MilkGlass, Notice, RouterLink, StageVideo],
  host: { class: 'flex grow flex-col' },
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly store = inject(EditionStore);

  protected readonly error = computed(() => {
    const error = this.store.error();
    return error ? errorMessage(error) : null;
  });

  protected readonly view = computed(() => {
    const current = this.store.current();
    if (!current) return null;

    const { stage, index, closesAt, msLeft, open } = current;
    return {
      ...stage,
      open,
      left: timeLeft(msLeft),
      closesOn: closesAt && formatDate(closesAt),
      level: (index + 1) / STAGES.length,
      steps: STAGES.map((step, position) => ({
        title: step.title,
        state: position < index ? 'done' : position === index ? 'now' : 'next',
      })),
    };
  });

  constructor() {
    void this.store.reload();
  }
}
