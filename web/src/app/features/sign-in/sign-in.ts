import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage } from '../../core/error-messages';
import { Session } from '../../core/session';
import { AppError } from '../../data/app-error';
import { Notice } from '../../shared/notice';
import { Door } from './door';

@Component({
  selector: 'app-sign-in',
  imports: [Door, Notice],
  template: `
    <app-door>
      <h1 class="text-[clamp(3.6rem,17vw,6.5rem)]">Milky Awards</h1>
      <p class="max-w-[30ch] text-xl">
        Los premios del grupo. Tú pones las categorías, tú nominas y tú votas.
      </p>
      @if (error(); as message) {
        <app-notice>
          <span>{{ message }}</span>
          @if (canRetry()) {
            <button class="link" type="button" [disabled]="busy()" (click)="retry()">
              Probar otra vez
            </button>
          }
        </app-notice>
      }
      <button class="btn text-lg" type="button" [disabled]="busy()" (click)="signIn()">
        Entrar con Discord
      </button>
      <p class="text-faint">Solo entra quien esté en la lista de invitados.</p>
    </app-door>
  `,
})
export class SignIn {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly busy = signal(false);
  private readonly failure = signal<unknown>(null);
  protected readonly error = computed(() => {
    const error = this.failure() ?? this.session.error();
    return error ? errorMessage(error) : null;
  });

  /** After a refusal from Discord, only signing in again helps. */
  protected readonly canRetry = computed(() => {
    const error = this.session.error();
    return !this.failure() && !(error instanceof AppError && error.code === 'sign_in_failed');
  });

  protected async signIn(): Promise<void> {
    this.busy.set(true);
    try {
      await this.session.signIn();
    } catch (error) {
      this.failure.set(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected async retry(): Promise<void> {
    this.busy.set(true);
    this.failure.set(null);
    await this.session.retry();
    this.busy.set(false);
    // The guards know where each visitor belongs.
    if (this.session.status() !== 'error') await this.router.navigateByUrl('/');
  }
}
