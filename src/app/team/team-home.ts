import { Component, effect, inject, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { ClaimsStore } from '../core/claims-store';

/** /review: open the first claim in the queue, like the mock does. */
@Component({
  template: `
    @if (store.loaded() && !store.items().length && !store.error()) {
      <div class="card stack">
        <h2>No incoming claims</h2>
        <div class="sub">Claims appear here as soon as a contractor submits them.</div>
      </div>
    }
  `,
})
export class TeamHome {
  protected readonly store = inject(ClaimsStore);
  private readonly router = inject(Router);

  constructor() {
    effect(() => {
      const first = this.store.items()[0];
      if (first) untracked(() => this.router.navigate(['/review', first.claimId], { replaceUrl: true }));
    });
  }
}
