import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  host: { class: 'mx-auto block w-full max-w-6xl px-5 pt-2 pb-16 sm:px-10' },
  template: `
    <nav class="mb-8 flex flex-wrap gap-x-6 gap-y-1 text-lg" aria-label="Administración">
      @for (page of pages; track page.path) {
        <a
          class="rounded border-b-4 border-transparent py-2 font-semibold"
          [routerLink]="page.path"
          routerLinkActive="border-spot!"
          ariaCurrentWhenActive="page"
          >{{ page.title }}</a
        >
      }
    </nav>
    <router-outlet />
  `,
})
export class Admin {
  protected readonly pages = [
    { path: 'etapa', title: 'Etapa' },
    { path: 'categorias', title: 'Categorías' },
    { path: 'clips', title: 'Clips' },
    { path: 'invitados', title: 'Invitados' },
  ];
}
