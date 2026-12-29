import {
  afterRenderEffect,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

/** A button for what is hard to undo: it asks in place before doing anything. */
@Component({
  selector: 'app-confirm-button',
  host: { class: 'block', '(keydown.escape)': 'cancel()' },
  template: `
    @if (asking()) {
      <div class="flex flex-wrap items-center gap-3" role="group" [attr.aria-label]="question()">
        <p class="basis-full font-semibold">{{ question() }}</p>
        <button #no class="btn btn-outline" type="button" (click)="cancel()">No</button>
        <button class="btn" type="button" (click)="confirm()">{{ confirmLabel() }}</button>
      </div>
    } @else {
      <button
        #trigger
        class="btn btn-outline"
        type="button"
        [disabled]="disabled()"
        (click)="asking.set(true)"
      >
        {{ label() }}
      </button>
    }
  `,
})
export class ConfirmButton {
  readonly label = input.required<string>();
  readonly question = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly disabled = input(false);
  readonly confirmed = output<void>();

  protected readonly asking = signal(false);
  private readonly no = viewChild<ElementRef<HTMLElement>>('no');
  private readonly trigger = viewChild<ElementRef<HTMLElement>>('trigger');
  private canceled = false;

  constructor() {
    // The button that had the focus disappears, so the focus follows the conversation.
    afterRenderEffect(() => {
      this.no()?.nativeElement.focus();
      const trigger = this.trigger();
      if (trigger && this.canceled) trigger.nativeElement.focus();
      this.canceled = false;
    });
  }

  protected cancel(): void {
    this.canceled = this.asking();
    this.asking.set(false);
  }

  protected confirm(): void {
    this.asking.set(false);
    this.confirmed.emit();
  }
}
