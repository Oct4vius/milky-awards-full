import { Component, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { HOME } from '../../core/guards';
import { Session } from '../../core/session';
import { Avatar } from '../../shared/avatar';

/** What surrounds every page once inside. */
@Component({
  selector: 'app-shell',
  imports: [Avatar, RouterLink, RouterOutlet],
  host: { class: 'flex min-h-dvh flex-col' },
  template: `
    <header class="flex items-center justify-between gap-4 px-5 py-4 sm:px-10">
      <a class="rounded font-display text-2xl leading-none" routerLink="/">Milky Awards</a>
      @if (session.member(); as member) {
        <div class="flex items-center gap-3">
          @if (member.is_admin) {
            <a class="link" routerLink="/admin">Admin</a>
          }
          <app-avatar [name]="member.display_name" [url]="member.avatar_url" />
          <span class="hidden font-semibold sm:inline">{{ member.display_name }}</span>
          <button class="link min-h-11" type="button" (click)="session.signOut()">Salir</button>
        </div>
      }
    </header>
    <main class="flex grow flex-col"><router-outlet /></main>
  `,
})
export class Shell {
  protected readonly session = inject(Session);

  constructor() {
    const router = inject(Router);
    effect(() => {
      const status = this.session.status();
      if (status === 'signed-out' || status === 'not-invited')
        void router.navigateByUrl(HOME[status]);
    });
  }
}
