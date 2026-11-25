import { Component, effect, inject, untracked } from '@angular/core';
import { MatAnchor } from '@angular/material/button';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ClaimsStore } from '../core/claims-store';
import { Session } from '../core/session';
import { StatusBadge } from '../shared/status-badge';

/** The mock's two-column layout: claim list on the left, the selected claim on the right. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatAnchor, StatusBadge],
  templateUrl: './shell.html',
})
export class Shell {
  protected readonly session = inject(Session);
  protected readonly store = inject(ClaimsStore);

  constructor() {
    // Load the list whenever the signed-in user changes.
    effect(() => {
      if (this.session.me()) untracked(() => this.store.reload());
    });
  }
}
