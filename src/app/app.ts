import { Component, Injector, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { Router, RouterOutlet } from '@angular/router';
import { AuthService } from '@auth0/auth0-angular';
import { environment } from '../environments/environment';
import { ClaimsStore } from './core/claims-store';
import { DevAuth } from './core/dev-auth';
import { Session } from './core/session';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MatButtonToggleGroup, MatButtonToggle, MatButton],
  templateUrl: './app.html',
})
export class App {
  protected readonly session = inject(Session);
  protected readonly dev = inject(DevAuth);
  private readonly store = inject(ClaimsStore);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  protected readonly devMode = environment.auth.mode === 'dev';
  protected readonly devUsers = environment.devUsers;

  protected async switchUser(key: string) {
    if (key === this.dev.user()) return;
    this.dev.set(key);
    this.store.clear();
    await this.session.reload();
    await this.router.navigateByUrl('/');
  }

  protected signOut() {
    // AuthService is only provided in auth0 mode, so resolve it lazily.
    this.injector.get(AuthService).logout({ logoutParams: { returnTo: window.location.origin } });
  }
}
