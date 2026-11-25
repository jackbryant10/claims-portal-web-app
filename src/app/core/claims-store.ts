import { Injectable, inject, signal } from '@angular/core';
import { Api } from './api';
import { ClaimListItem } from './models';
import { problemMessage } from './problem';
import { Session } from './session';

/** The sidebar list: my company's claims (contractor) or the incoming queue (team). */
@Injectable({ providedIn: 'root' })
export class ClaimsStore {
  private readonly api = inject(Api);
  private readonly session = inject(Session);
  private version = 0;

  readonly items = signal<ClaimListItem[]>([]);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  async reload() {
    const v = ++this.version;
    try {
      const items = this.session.isContractor()
        ? await this.api.contractorClaims()
        : this.session.isTeam()
          ? await this.api.teamClaims()
          : [];
      if (v !== this.version) return; // a newer reload (or a user switch) won
      this.items.set(items);
      this.error.set(null);
    } catch (e) {
      if (v === this.version) this.error.set(problemMessage(e, 'Claims could not be loaded.'));
    } finally {
      if (v === this.version) this.loaded.set(true);
    }
  }

  clear() {
    this.version++;
    this.items.set([]);
    this.loaded.set(false);
    this.error.set(null);
  }
}
