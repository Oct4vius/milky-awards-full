import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EditionStore } from '../../core/edition-store';
import { errorMessage } from '../../core/error-messages';
import { deadlineOf, STAGES } from '../../core/stages';
import { formatDate, timeLeft } from '../../core/time';
import { MilkGlass } from '../../shared/milk-glass';
import { Notice } from '../../shared/notice';

const CLOCK_TICK = 20_000;

@Component({
  selector: 'app-home',
  imports: [MilkGlass, Notice, RouterLink],
  host: { class: 'flex grow flex-col' },
  templateUrl: './home.html',
})
export class Home {
  protected readonly store = inject(EditionStore);
  private readonly now = signal(Date.now());

  protected readonly error = computed(() => {
    const error = this.store.error();
    return error ? errorMessage(error) : null;
  });

  protected readonly current = computed(() => {
    const edition = this.store.edition();
    const index = STAGES.findIndex((stage) => stage.id === edition?.stage);
    if (!edition || index < 0) return null;

    const stage = STAGES[index];
    const deadline = deadlineOf(edition, stage);
    const left = deadline ? timeLeft(Date.parse(deadline) - this.now()) : null;
    return {
      ...stage,
      year: edition.year,
      left,
      closesOn: deadline && left ? formatDate(deadline) : null,
      closed: deadline !== null && left === null,
      level: (index + 1) / STAGES.length,
      steps: STAGES.map((step, position) => ({
        title: step.title,
        state: position < index ? 'done' : position === index ? 'now' : 'next',
      })),
    };
  });

  constructor() {
    const clock = setInterval(() => this.now.set(Date.now()), CLOCK_TICK);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
    void this.store.reload();
  }
}
