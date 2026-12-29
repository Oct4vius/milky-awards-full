import { Routes } from '@angular/router';
import { guestGuard, memberGuard, notInvitedGuard } from './core/guards';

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
    ],
  },
  { path: '**', redirectTo: '' },
];
