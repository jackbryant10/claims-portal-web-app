import { DatePipe } from '@angular/common';
import { Component, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Api } from '../core/api';
import { ClaimsStore } from '../core/claims-store';
import { ClaimDetail, ClaimFileItem, FileType, FindingItem } from '../core/models';
import { problemMessage } from '../core/problem';
import { Toast } from '../core/toast';
import { ClaimLinks, LinkRow } from '../shared/claim-links';
import { askMessage, confirm } from '../shared/dialogs';
import { FileIcon } from '../shared/icons';
import { StatusBadge } from '../shared/status-badge';
import { UsdPipe, sumAmounts } from '../shared/usd.pipe';

const MAX_AMOUNT = 9_999_999_999.99;

/** /review/:id: the team's savings review of one claim. */
@Component({
  imports: [DatePipe, MatButton, MatFormField, MatInput, FileIcon, StatusBadge, UsdPipe, ClaimLinks],
  templateUrl: './team-claim-page.html',
})
export class TeamClaimPage {
  private readonly api = inject(Api);
  private readonly store = inject(ClaimsStore);
  private readonly toast = inject(Toast);
  private readonly dialog = inject(MatDialog);
  private version = 0;

  /** Route param. */
  readonly id = input.required<string>();

  protected readonly detail = signal<ClaimDetail | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  /** Photo SAS URLs by claimFileId; null = no preview available. */
  protected readonly photoUrls = signal<Record<number, string | null>>({});

  protected readonly newDescription = signal('');
  protected readonly newAmount = signal('');
  private readonly descriptionInput = viewChild<ElementRef<HTMLInputElement>>('desc');

  protected readonly claim = computed(() => this.detail()!.claim);
  protected readonly sent = computed(() => this.claim().statusCode === 'FindingsSent');
  protected readonly canRequestInfo = computed(() => ['Submitted', 'InReview'].includes(this.claim().statusCode));
  protected readonly total = computed(() => sumAmounts(this.detail()?.findings ?? []));
  protected readonly photos = computed(() => this.detail()?.files.filter((f) => f.fileTypeId === FileType.Photo) ?? []);
  /** Links the contractor attached (read-only here). */
  protected readonly linkRows = computed<LinkRow[]>(() =>
    (this.detail()?.links ?? []).map((l) => ({ key: String(l.claimLinkId), url: l.url, label: l.label })),
  );

  protected readonly documents = computed(() => {
    const files = this.detail()?.files ?? [];
    const of = (t: number) => files.find((f) => f.fileTypeId === t) ?? null;
    return [
      { label: 'Eagle report', file: of(FileType.EagleReport) },
      { label: 'Insurance estimate', file: of(FileType.InsuranceEstimate) },
      ...files
        .filter((f) => f.fileTypeId === FileType.Supporting)
        .map((f) => ({ label: 'Supporting document', file: f as ClaimFileItem | null })),
    ];
  });

  /** Questions to the contractor and their replies, oldest first. */
  protected readonly messages = computed(() =>
    (this.detail()?.events ?? [])
      .filter((e) => (e.eventType === 'InfoRequested' || e.eventType === 'InfoProvided') && e.message)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => {
        this.detail.set(null);
        this.photoUrls.set({});
        this.newDescription.set('');
        this.newAmount.set('');
        this.load(id);
      });
    });
  }

  protected value(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  private async load(id = Number(this.id())) {
    const v = ++this.version;
    try {
      const d = await this.api.claim(id);
      if (v !== this.version) return;
      this.detail.set(d);
      this.error.set(null);
      this.loadPhotoUrls(d);
    } catch (e) {
      if (v === this.version) this.error.set(problemMessage(e, 'This claim could not be loaded.'));
    }
  }

  private async loadPhotoUrls(d: ClaimDetail) {
    const id = d.claim.claimId;
    const known = this.photoUrls();
    const todo = d.files.filter((f) => f.fileTypeId === FileType.Photo && !(f.claimFileId in known));
    await Promise.allSettled(
      todo.map(async (f) => {
        let url: string | null = null;
        try {
          url = (await this.api.downloadUrl(id, f.claimFileId)).url;
        } catch {
          /* show the placeholder tile */
        }
        if (this.detail()?.claim.claimId === id) this.photoUrls.update((m) => ({ ...m, [f.claimFileId]: url }));
      }),
    );
  }

  protected noPreview(f: ClaimFileItem) {
    this.photoUrls.update((m) => ({ ...m, [f.claimFileId]: null }));
  }

  /** Opens a file in a new tab via a short-lived download URL. */
  protected async view(f: ClaimFileItem) {
    // Open the tab now, while we still have the click, so popup blockers allow it.
    const tab = window.open('', '_blank');
    try {
      const { url } = await this.api.downloadUrl(this.claim().claimId, f.claimFileId);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.location.href = url;
      }
    } catch (e) {
      tab?.close();
      this.toast.show(problemMessage(e, 'The file could not be opened.'));
    }
  }

  // ----- findings -----

  protected async addFinding() {
    const description = this.newDescription().trim();
    const raw = this.newAmount().trim();
    const amount = raw === '' ? null : Number(raw);
    if (!description) return this.toast.show('Describe what was missed or underpriced.');
    if (amount !== null && !(amount >= 0 && amount <= MAX_AMOUNT)) {
      return this.toast.show('Enter an amount of 0 or more, or leave it blank for pricing pending.');
    }
    await this.act(async () => {
      await this.api.addFinding(this.claim().claimId, { description, amount });
      this.newDescription.set('');
      this.newAmount.set('');
      this.store.reload(); // the first finding moves a New claim to In review
    }, 'The finding could not be added.');
    this.descriptionInput()?.nativeElement.focus();
  }

  protected removeFinding(f: FindingItem) {
    return this.act(() => this.api.deleteFinding(this.claim().claimId, f.findingId), 'The finding could not be removed.');
  }

  // ----- actions -----

  protected async sendFindings() {
    const d = this.detail()!;
    if (!d.findings.length) return this.toast.show('Add at least one finding first.');
    const n = d.findings.length;
    const ok = await confirm(this.dialog, {
      title: 'Send findings to the contractor?',
      message: `${d.claim.contractorName} will be emailed ${n} finding${n === 1 ? '' : 's'} with ${new UsdPipe().transform(this.total())} in potential savings. Findings can't be changed after they are sent.`,
      confirm: 'Send findings',
    });
    if (!ok) return;
    await this.act(async () => {
      await this.api.sendFindings(d.claim.claimId);
      this.toast.show('Findings sent to contractor.');
      this.store.reload();
    }, 'The findings could not be sent.');
  }

  protected async requestInfo() {
    const message = await askMessage(this.dialog, {
      title: 'Request more information',
      label: 'What do you need from the contractor?',
      placeholder: 'e.g. Close-up photos of the ridge and the chimney flashing',
      send: 'Send request',
    });
    if (!message) return;
    await this.act(async () => {
      await this.api.requestInfo(this.claim().claimId, message);
      this.toast.show('Request sent to contractor.');
      this.store.reload();
    }, 'The request could not be sent.');
  }

  /** Runs a change, then reloads the claim. */
  private async act(fn: () => Promise<unknown>, fallback: string) {
    this.busy.set(true);
    try {
      await fn();
      await this.load();
    } catch (e) {
      this.toast.show(problemMessage(e, fallback));
    } finally {
      this.busy.set(false);
    }
  }
}
