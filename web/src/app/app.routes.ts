import { Routes } from '@angular/router';
import { adminGuard, guestGuard, memberGuard, notInvitedGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'entrar',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/sign-in/sign-in').then((m) => m.SignIn),
  },
  {
    path: 'sin-invitacion',
    canActivate: [notInvitedGuard],
    loadComponent: () => import('./features/sign-in/not-invited').then((m) => m.NotInvited),
  },
  {
    path: 'gala',
    canActivate: [adminGuard],
    loadChildren: () => import('./features/gala/gala.routes'),
  },
  {
    path: '',
    canActivate: [memberGuard],
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./features/home/home').then((m) => m.Home),
      },
      {
        path: 'categorias',
        loadComponent: () => import('./features/categories/categories').then((m) => m.Categories),
      },
      {
        path: 'nominar',
        loadComponent: () => import('./features/nominate/nominate').then((m) => m.Nominate),
      },
      {
        path: 'votar',
        loadComponent: () => import('./features/vote/vote').then((m) => m.Vote),
      },
      {
        path: 'palmares',
        loadComponent: () => import('./features/winners/winners').then((m) => m.Winners),
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () => import('./features/admin/admin').then((m) => m.Admin),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'etapa' },
          {
            path: 'etapa',
            loadComponent: () => import('./features/admin/stage').then((m) => m.Stage),
          },
          {
            path: 'categorias',
            loadComponent: () =>
              import('./features/admin/review-categories').then((m) => m.ReviewCategories),
          },
          {
            path: 'clips',
            loadComponent: () => import('./features/admin/review-clips').then((m) => m.ReviewClips),
          },
          {
            path: 'invitados',
            loadComponent: () => import('./features/admin/members').then((m) => m.Members),
          },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
