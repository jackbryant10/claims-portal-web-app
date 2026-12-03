import { HttpErrorResponse } from '@angular/common/http';
import { InviteLookup } from '../core/models';
import { problemMessage } from '../core/problem';

/** What the /join page is showing. */
export type JoinState =
  | { kind: 'loading' }
  /** Not signed in yet: show the invite and offer sign-up. */
  | { kind: 'ready'; invite: InviteLookup }
  /** Dev header sign-in: no Auth0 sign-up to send them to. */
  | { kind: 'dev'; invite: InviteLookup }
  | { kind: 'redeeming' }
  /** Bad, expired, used or revoked link. */
  | { kind: 'invalid'; message: string }
  /** Signed in with an account that doesn't match the invite (e.g. another email). */
  | { kind: 'wrong-account'; message: string }
  /** Signed in with an account that is already set up. */
  | { kind: 'already'; message: string }
  /** Anything else (Auth0 or network trouble): worth trying again. */
  | { kind: 'error'; message: string };

/** Maps a failed redeem to what the page should say. The API's messages are written for the invitee. */
export function redeemFailure(err: unknown): JoinState {
  const status = err instanceof HttpErrorResponse ? err.status : 0;
  const message = problemMessage(err, 'Your account could not be set up. Try again in a minute.');
  switch (status) {
    case 404:
      return { kind: 'invalid', message };
    case 403:
      return { kind: 'wrong-account', message };
    case 409:
      return { kind: 'already', message };
    default:
      return { kind: 'error', message };
  }
}

/**
 * Someone signed in opened an invite: is it theirs? If not (e.g. an admin opening the link they just
 * sent, in the same browser), the page offers to sign out instead of trying to redeem it.
 */
export function signedInState(inviteEmail: string, signedInEmail: string | null): 'redeem' | JoinState {
  const same = !!signedInEmail && signedInEmail.trim().toLowerCase() === inviteEmail.trim().toLowerCase();
  if (same) return 'redeem';
  const who = signedInEmail ? `as ${signedInEmail}` : 'with another account';
  return {
    kind: 'wrong-account',
    message: `You're signed in ${who}, but this invite is for ${inviteEmail}. Sign out to accept it with that email address.`,
  };
}

/** Where Auth0 should send the invitee back to after sign-up or sign-in (kept in appState, not matched by Auth0). */
export function joinPath(token: string) {
  return `/join?invite=${encodeURIComponent(token)}`;
}

const PENDING_KEY = 'roofing.pendingInvite';

/**
 * Keeps the invite across a sign-out. Auth0 only returns to an exact Allowed Logout URL, so we sign
 * out to plain /join and pick the token up from here. sessionStorage: this tab only.
 */
export const pendingInvite = {
  save(token: string) {
    try {
      sessionStorage.setItem(PENDING_KEY, token);
    } catch {
      /* storage unavailable: they can open the email link again */
    }
  },
  take(): string | null {
    try {
      const token = sessionStorage.getItem(PENDING_KEY);
      sessionStorage.removeItem(PENDING_KEY);
      return token;
    } catch {
      return null;
    }
  },
};
