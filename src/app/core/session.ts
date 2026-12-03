import { Injectable, computed, inject, signal } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Api } from './api';
import { Me } from './models';
import { problemMessage } from './problem';

/** The signed-in user as the API sees them (GET /api/me). */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(Api);
  private pending: Promise<Me | null> | null = null;

  readonly me = signal<Me | null>(null);
  readonly error = signal<string | null>(null);
  readonly isContractor = computed(() => this.me()?.role === 'Contractor');
  readonly isTeam = computed(() => this.me()?.role === 'Reviewer' || this.me()?.role === 'Admin');
  readonly isAdmin = computed(() => this.me()?.role === 'Admin');

  /** Loads /api/me once; concurrent callers share the request. */
  ensure(): Promise<Me | null> {
    if (this.me()) return Promise.resolve(this.me());
    return (this.pending ??= this.load());
  }

  /** Drops the cached user and loads again (e.g. after switching dev user). */
  reload(): Promise<Me | null> {
    this.me.set(null);
    this.pending = this.load();
    return this.pending;
  }

  private async load(): Promise<Me | null> {
    try {
      const me = await this.api.me();
      this.me.set(me);
      this.error.set(null);
      return me;
    } catch (e) {
      this.me.set(null);
      this.error.set(problemMessage(e, 'We could not load your account.'));
      return null;
    } finally {
      this.pending = null;
    }
  }
}

export type Side = 'contractor' | 'team';

export function homeUrl(session: Session): string {
  return session.isContractor() ? '/claims/new' : '/review';
}

/** Loads the user before the shell renders. Never blocks: the shell shows any error. */
export const sessionGuard: CanActivateFn = async () => {
  await inject(Session).ensure();
  return true;
};

/** The empty path: send each role to its home page. */
export const homeGuard: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  return (await session.ensure()) ? router.parseUrl(homeUrl(session)) : true;
};

export function sideGuard(side: Side): CanActivateFn {
  return async () => {
    const session = inject(Session);
    const router = inject(Router);
    if (!(await session.ensure())) return false;
    const ok = side === 'contractor' ? session.isContractor() : session.isTeam();
    return ok || router.parseUrl(homeUrl(session));
  };
}
