import { Component, inject, input, model } from '@angular/core';
import { ClipReader } from '../../data/clips';
import { Finalist } from '../../data/models';
import { ClipPlayer } from '../../shared/clip-player';

/** Plays the clip of a finalist. */
@Component({
  selector: 'app-finalist-clip',
  imports: [ClipPlayer],
  template: `
    <app-clip-player
      [title]="clip().name"
      [youtubeId]="clip().youtube_id"
      [load]="load"
      [(playing)]="playing"
    />
  `,
})
export class FinalistClip {
  private readonly reader = inject(ClipReader);

  readonly clip = input.required<Finalist>();
  readonly playing = model.required<boolean>();
  protected readonly load = () => this.reader.url(this.clip().path ?? '');
}
