import { Routes } from '@angular/router';
import { GalaPresenter, GalaProgram } from '../../data/gala';
import { RehearsalGala } from '../../data/rehearsal/rehearsal-gala';
import { Gala } from './gala';

export default [
  { path: '', component: Gala },
  {
    path: 'ensayo',
    component: Gala,
    data: { rehearsal: true },
    // Everything the page asks for goes to the rehearsal: it has no way to reach the real gala.
    providers: [
      RehearsalGala,
      { provide: GalaProgram, useExisting: RehearsalGala },
      { provide: GalaPresenter, useExisting: RehearsalGala },
    ],
  },
] satisfies Routes;
