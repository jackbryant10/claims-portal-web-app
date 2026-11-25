import { Routes } from '@angular/router';
import { authGuardFn } from '@auth0/auth0-angular';
import { environment } from '../environments/environment';
import { homeGuard, sessionGuard, sideGuard } from './core/session';
import { Shell } from './layout/shell';

const signIn = environment.auth.mode === 'auth0' ? [authGuardFn, sessionGuard] : [sessionGuard];

export const routes: Routes = [
  {
    path: '',
    component: Shell,
    canActivate: signIn,
    children: [
      { path: '', pathMatch: 'full', canActivate: [homeGuard], children: [] },
      {
        path: 'claims/new',
        loadComponent: () => import('./contractor/claim-form').then((m) => m.ClaimForm),
        canActivate: [sideGuard('contractor')],
        title: 'New claim · Roofing Claims',
      },
      {
        path: 'claims/:id',
        loadComponent: () => import('./contractor/contractor-claim-page').then((m) => m.ContractorClaimPage),
        canActivate: [sideGuard('contractor')],
        title: 'Claim · Roofing Claims',
      },
      {
        path: 'review',
        loadComponent: () => import('./team/team-home').then((m) => m.TeamHome),
        canActivate: [sideGuard('team')],
        title: 'Incoming claims · Roofing Claims',
      },
      {
        path: 'review/:id',
        loadComponent: () => import('./team/team-claim-page').then((m) => m.TeamClaimPage),
        canActivate: [sideGuard('team')],
        title: 'Review · Roofing Claims',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
