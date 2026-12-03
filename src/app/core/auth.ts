import { Injectable, Injector, Signal, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '@auth0/auth0-angular';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';

/**
 * Auth0 actions that are safe to inject in dev mode too. AuthService only exists when the app is
 * configured with provideAuth0 (auth.mode 'auth0'), so it is resolved lazily and only then.
 */
@Injectable({ providedIn: 'root' })
export class SignIn {
  private readonly injector = inject(Injector);

  /** True when real Auth0 sign-in is configured; false with the dev header sign-in. */
  readonly enabled = environment.auth.mode === 'auth0';

  /**
   * Signed in to Auth0, whether or not the API knows the user yet (someone who just signed up and
   * has not redeemed their invite is signed in but has no role). Always false in dev mode.
   */
  readonly isAuthenticated: Signal<boolean> = this.enabled
    ? toSignal(this.auth.isAuthenticated$, { initialValue: false })
    : signal(false);

  private get auth() {
    return this.injector.get(AuthService);
  }

  /** Waits for Auth0 to finish loading (e.g. handling the redirect back), then says if signed in. */
  checkAuthenticated(): Promise<boolean> {
    return this.enabled ? firstValueFrom(this.auth.isAuthenticated$) : Promise.resolve(false);
  }

  /** The signed-in Auth0 user's email (from the ID token), or null. */
  async currentEmail(): Promise<string | null> {
    if (!this.enabled) return null;
    const user = await firstValueFrom(this.auth.user$);
    return user?.email ?? null;
  }

  /** Auth0's sign-up screen with the email filled in; comes back to `returnTo` (an app path). */
  signUp(email: string, returnTo: string) {
    return firstValueFrom(
      this.auth.loginWithRedirect({
        authorizationParams: { screen_hint: 'signup', login_hint: email },
        appState: { target: returnTo },
      }),
    );
  }

  /** Auth0's sign-in screen; comes back to `returnTo` (an app path). */
  signInTo(returnTo: string, email?: string) {
    return firstValueFrom(
      this.auth.loginWithRedirect({
        authorizationParams: email ? { login_hint: email } : {},
        appState: { target: returnTo },
      }),
    );
  }

  /** Signs out of Auth0 and comes back to `returnTo` (an app path; default the home page). */
  signOut(returnTo = '/') {
    this.auth.logout({ logoutParams: { returnTo: window.location.origin + returnTo } });
  }

  /**
   * Gets a new access token instead of the cached one, e.g. right after redeeming an invite, when
   * the role and company have just been added to the user's Auth0 profile.
   */
  async refreshToken() {
    await firstValueFrom(this.auth.getAccessTokenSilently({ cacheMode: 'off' }));
  }
}
