import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'organisations' },
  { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./features/auth/login').then(m => m.Login) },
  { path: 'inscription', canActivate: [guestGuard], loadComponent: () => import('./features/auth/register').then(m => m.Register) },
  { path: 'profil', canActivate: [authGuard], loadComponent: () => import('./features/auth/profile').then(m => m.Profile) },
  { path: 'organisations', canActivate: [authGuard], loadComponent: () => import('./features/orgs/org-list').then(m => m.OrgList) },
  {
    path: 'org/:organizationId',
    canActivate: [authGuard],
    loadComponent: () => import('./features/org/org-shell').then(m => m.OrgShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
      { path: 'tableau-de-bord', loadComponent: () => import('./features/org/dashboard').then(m => m.Dashboard) },
      { path: 'membres', loadComponent: () => import('./features/org/members').then(m => m.Members) },
      { path: 'cotisations', loadComponent: () => import('./features/org/contributions').then(m => m.Contributions) },
      { path: 'finances', loadComponent: () => import('./features/org/operations').then(m => m.Operations) },
      { path: 'activites', loadComponent: () => import('./features/org/activities').then(m => m.Activities) },
      { path: 'parametres', loadComponent: () => import('./features/org/settings').then(m => m.OrgSettings) },
      { path: 'paiement', loadComponent: () => import('./features/org/payment-status').then(m => m.PaymentStatus) },
    ],
  },
  { path: '**', redirectTo: 'organisations' },
];
