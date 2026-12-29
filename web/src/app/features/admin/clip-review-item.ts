import { Component, inject, input, output, signal } from '@angular/core';
import { Action } from '../../core/action';
import { ClipAdmin, ClipReader } from '../../data/clips';
import { ClipToReview } from '../../data/models';
import { ClipPlayer } from '../../shared/clip-player';
import { ConfirmButton } from '../../shared/confirm-button';
import { Notice } from '../../shared/notice';

/** A clip with who sent it, which only admins see, and the decision about it. */
@Component({
  selector: 'li[app-clip-review-item]',
  imports: [ClipPlayer, ConfirmButton, Notice],
  host: { class: 'flex min-w-0 flex-col gap-3' },
  template: `
    <app-clip-player
      [title]="clip().title"
      [youtubeId]="clip().youtube_id"
      [load]="load"
      [(playing)]="playing"
    />
    <div>
      <h3 class="text-xl leading-tight font-bold wrap-anywhere">{{ clip().title }}</h3>
      <p class="wrap-anywhere">{{ clip().category_title }}</p>
      <p class="text-faint wrap-anywhere">Lo mandó {{ clip().author_name }}</p>
    </div>
    @if (action.error(); as message) {
      <app-notice>{{ message }}</app-notice>
    }
    @if (editable()) {
      <div class="flex flex-wrap gap-3">
        @if (clip().status === 'pending') {
          <button class="btn" type="button" [disabled]="action.running()" (click)="review(true)">
            Aprobar
          </button>
        }
        <app-confirm-button
          label="Rechazar"
          question="¿Rechazarlo? Quien lo eligió tendrá que escoger otro, y no se puede deshacer."
          confirmLabel="Sí, rechazar"
          [disabled]="action.running()"
          (confirmed)="review(false)"
        />
      </div>
    }
  `,
})
export class ClipReviewItem {
  private readonly clips = inject(ClipAdmin);
  private readonly reader = inject(ClipReader);

  readonly clip = input.required<ClipToReview>();
  readonly editable = input.required<boolean>();
  readonly reviewed = output<void>();

  protected readonly action = new Action();
  protected readonly playing = signal(false);
  protected readonly load = () => this.reader.url(this.clip().path ?? '');

  protected async review(approve: boolean): Promise<void> {
    if (await this.action.run(() => this.clips.review(this.clip(), approve))) this.reviewed.emit();
  }
}
