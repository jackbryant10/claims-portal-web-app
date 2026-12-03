import { HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { MatAnchor, MatButton } from '@angular/material/button';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../core/api';
import { SignIn } from '../core/auth';
import { problemMessage } from '../core/problem';
import { Session } from '../core/session';
import { Toast } from '../core/toast';
import { JoinState, joinPath, pendingInvite, redeemFailure, signedInState } from './join-state';

/**
 * /join?invite=<token>: where invite emails land. Not signed in: shows who invited them and sends
 * them to Auth0's sign-up screen (email filled in), which brings them back here. Signed in: redeems
 * the invite, which sets their role and company in Auth0, then gets a fresh token and goes home.
 */
@Component({
  imports: [DatePipe, MatButton, MatAnchor, RouterLink],
  template: `
    <div class="wrap single">
      <div class="card stack">
        @switch (state().kind) {
          @case ('loading') {
            <div class="sub">Checking your invite…</div>
          }
          @case ('redeeming') {
            <h2>Setting up your account…</h2>
            <div class="sub">This only takes a moment.</div>
          }
          @case ('ready') {
            @if (invite(); as i) {
              <h2>{{ title(i) }}</h2>
              <div class="sub">{{ intro(i) }}</div>
              <div class="hint">
                Create your account with <b>{{ i.email }}</b>. The invite only works with that email address.
                It expires {{ i.expiresAt | date: 'MMMM d' }}.
              </div>
              <div class="row wrapline">
                <button mat-flat-button type="button" [disabled]="busy()" (click)="signUp(i.email)">Create account</button>
                <button mat-stroked-button type="button" [disabled]="busy()" (click)="signInInstead(i.email)">
                  I already have an account
                </button>
              </div>
            }
          }
          @case ('dev') {
            @if (invite(); as i) {
              <h2>{{ title(i) }}</h2>
              <div class="sub">{{ intro(i) }} ({{ i.email }})</div>
              <div class="hint">
                Sign-up goes through Auth0, and this build uses the dev header sign-in. Set
                <code>auth.mode</code> to <code>'auth0'</code> in the environment file to try the full invite flow.
              </div>
            }
          }
          @case ('invalid') {
            <h2>This invite can't be used</h2>
            <div class="sub">{{ message() }}</div>
            @if (signIn.isAuthenticated()) {
              <div class="row"><a mat-stroked-button routerLink="/">Go to Claims Portal</a></div>
            }
          }
          @case ('wrong-account') {
            <h2>Wrong account</h2>
            <div class="sub">{{ message() }}</div>
            <div class="row">
              <button mat-flat-button type="button" (click)="switchAccount()">Sign out and use the invite</button>
            </div>
          }
          @case ('already') {
            <h2>You're already set up</h2>
            <div class="sub">{{ message() }}</div>
            <div class="row wrapline">
              <a mat-flat-button routerLink="/">Go to Claims Portal</a>
              <button mat-stroked-button type="button" (click)="switchAccount()">Use a different account</button>
            </div>
          }
          @case ('error') {
            <h2>Something went wrong</h2>
            <div class="sub">{{ message() }}</div>
            <div class="row">
              <button mat-flat-button type="button" (click)="start()">Try again</button>
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class JoinPage {
  private readonly api = inject(Api);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly toast = inject(Toast);
  protected readonly signIn = inject(SignIn);

  /** ?invite= query parameter. */
  readonly inviteToken = input<string | undefined>(undefined, { alias: 'invite' });

  protected readonly state = signal<JoinState>({ kind: 'loading' });
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      this.inviteToken();
      untracked(() => this.start());
    });
  }

  protected invite() {
    const s = this.state();
    return s.kind === 'ready' || s.kind === 'dev' ? s.invite : null;
  }

  protected message() {
    const s = this.state();
    return 'message' in s ? s.message : '';
  }

  protected title(i: { companyName: string | null; role: string }) {
    return i.companyName ? `Join ${i.companyName} on Claims Portal` : 'Join the Claims Portal team';
  }

  protected intro(i: { invitedByName: string | null; name: string | null }) {
    const who = i.invitedByName ?? 'Our team';
    return `${i.name ? `Hi ${i.name}, ` : ''}${who} invited you to Claims Portal.`;
  }

  protected async start() {
    const token = this.inviteToken()?.trim();
    if (!token) {
      const pending = pendingInvite.take();   // back from "sign out and use the invite"
      if (pending) {
        await this.router.navigateByUrl(joinPath(pending), { replaceUrl: true });
        return;
      }
      this.state.set({ kind: 'invalid', message: 'This link is missing its invite code. Open the link from your invite email again.' });
      return;
    }

    this.state.set({ kind: 'loading' });
    const signedIn = await this.signIn.checkAuthenticated();

    try {
      const invite = await this.api.lookupInvite(token);
      if (!signedIn) {
        this.state.set(this.signIn.enabled ? { kind: 'ready', invite } : { kind: 'dev', invite });
        return;
      }
      // Only redeem for the account the invite was sent to (back from sign-up). Anyone else signed in
      // in this browser, e.g. the admin who just sent it, is asked to sign out first.
      const next = signedInState(invite.email, await this.signIn.currentEmail());
      if (next === 'redeem') await this.redeem(token);
      else this.state.set(next);
    } catch (e) {
      this.state.set(
        e instanceof HttpErrorResponse && e.status === 404
          ? { kind: 'invalid', message: problemMessage(e) }
          : { kind: 'error', message: problemMessage(e, 'Your invite could not be checked. Try again in a minute.') },
      );
    }
  }

  /** Signed in (back from Auth0): claim the invite, pick up the new role and go in. */
  private async redeem(token: string) {
    this.state.set({ kind: 'redeeming' });
    try {
      await this.api.redeemInvite(token);
    } catch (e) {
      this.state.set(redeemFailure(e));
      return;
    }

    try {
      // The token we hold was issued before the role existed. A fresh one carries it.
      await this.signIn.refreshToken();
      if (await this.session.reload()) {
        this.toast.show('Welcome to Claims Portal.');
        await this.router.navigateByUrl('/');
        return;
      }
    } catch {
      /* fall through to a full sign-in */
    }
    // The account is set up; a full sign-in round trip (no password prompt: the Auth0 session is live)
    // issues a token through the post-login Action for certain.
    await this.signIn.signInTo('/');
  }

  protected async signUp(email: string) {
    this.busy.set(true);
    await this.signIn.signUp(email, joinPath(this.inviteToken()!.trim()));
  }

  protected async signInInstead(email: string) {
    this.busy.set(true);
    await this.signIn.signInTo(joinPath(this.inviteToken()!.trim()), email);
  }

  /** Signs out and comes straight back to this invite (needs /join in Auth0's Allowed Logout URLs). */
  protected switchAccount() {
    pendingInvite.save(this.inviteToken()!.trim());
    this.signIn.signOut('/join');
  }
}
