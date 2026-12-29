import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** The way to the rehearsal, which works in any stage. */
@Component({
  selector: 'app-rehearse',
  imports: [RouterLink],
  host: { class: 'block max-w-[46ch]' },
  template: `
    <h2 class="text-3xl">Ensayar la gala</h2>
    <p class="mt-2">
      Con premios inventados. Sirve para practicar y para probar el sonido por Discord cuando
      quieras.
    </p>
    <a class="btn btn-outline mt-4" routerLink="/gala/ensayo">Ensayar</a>
  `,
})
export class Rehearse {}
