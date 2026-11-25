import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { Api } from '../core/api';
import { ClaimDetail } from '../core/models';
import { problemMessage } from '../core/problem';
import { ClaimForm } from './claim-form';
import { ClaimStatus } from './claim-status';

/** /claims/:id: a draft opens in the form, anything else shows its status. */
@Component({
  imports: [ClaimForm, ClaimStatus],
  template: `
    @if (error(); as err) {
      <div class="card stack">
        <h2>Claim unavailable</h2>
        <div class="sub">{{ err }}</div>
      </div>
    } @else if (detail(); as d) {
      @if (d.claim.statusCode === 'Draft') {
        <app-claim-form [draft]="d" (submitted)="load()" />
      } @else {
        <app-claim-status [detail]="d" (changed)="load()" />
      }
    }
  `,
})
export class ContractorClaimPage {
  private readonly api = inject(Api);
  private version = 0;

  /** Route param. */
  readonly id = input.required<string>();

  protected readonly detail = signal<ClaimDetail | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => {
        this.detail.set(null);
        this.load(id);
      });
    });
  }

  async load(id = Number(this.id())) {
    const v = ++this.version;
    try {
      const d = await this.api.claim(id);
      if (v !== this.version) return;
      this.detail.set(d);
      this.error.set(null);
    } catch (e) {
      if (v === this.version) this.error.set(problemMessage(e, 'This claim could not be loaded.'));
    }
  }
}
