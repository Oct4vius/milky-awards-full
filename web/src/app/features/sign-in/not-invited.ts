import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../../core/session';
import { Door } from './door';

@Component({
  selector: 'app-not-invited',
  imports: [Door],
  template: `
    <app-door>
      <h1 class="text-[clamp(2.6rem,11vw,4.5rem)]">Tú no estás en la lista</h1>
      <p class="max-w-[36ch] text-xl">
        Pídele a un admin que te anote con tu usuario de Discord y vuelve a entrar.
      </p>
      <button class="btn text-lg" type="button" (click)="leave()">Entrar con otra cuenta</button>
    </app-door>
  `,
})
export class NotInvited {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected async leave(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/entrar');
  }
}
