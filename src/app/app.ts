import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { Router, RouterOutlet } from '@angular/router';
import { environment } from '../environments/environment';
import { SignIn } from './core/auth';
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
  protected readonly signIn = inject(SignIn);
  private readonly store = inject(ClaimsStore);
  private readonly router = inject(Router);

  protected readonly devMode = environment.auth.mode === 'dev';
  protected readonly devUsers = environment.devUsers;

  protected async switchUser(key: string) {
    if (key === this.dev.user()) return;
    this.dev.set(key);
    this.store.clear();
    await this.session.reload();
    await this.router.navigateByUrl('/');
  }
}
