import { Component, computed, inject, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Api } from '../core/api';
import { ClaimsStore } from '../core/claims-store';
import { ClaimDetail, FileType } from '../core/models';
import { problemMessage } from '../core/problem';
import { Toast } from '../core/toast';
import { PDF_ACCEPT, PHOTO_ACCEPT, Uploads, checkFile, isPdf } from '../core/uploads';
import { ClaimLinks, LinkRow, NewLink } from '../shared/claim-links';
import { CheckIcon, FileIcon } from '../shared/icons';
import { StatusBadge } from '../shared/status-badge';
import { UsdPipe, sumAmounts } from '../shared/usd.pipe';

type StepState = 'done' | 'now' | 'todo';

/** "an Eagle report, the estimate and 3 photos": what a submitted claim included. */
export function receivedSummary(hasEagle: boolean, photos: number, links: number): string {
  const parts = [
    ...(hasEagle ? ['Eagle report'] : []),
    'estimate',
    `${photos} photo${photos === 1 ? '' : 's'}`,
    ...(links ? [`${links} link${links === 1 ? '' : 's'}`] : []),
  ];
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `${list[0].toUpperCase()}${list.slice(1)} received`;
}

/** Contractor view of a submitted claim: the timeline, and the findings once sent. */
@Component({
  selector: 'app-claim-status',
  imports: [StatusBadge, CheckIcon, FileIcon, UsdPipe, MatButton, MatFormField, MatInput, MatProgressBar, MatProgressSpinner, ClaimLinks],
  templateUrl: './claim-status.html',
})
export class ClaimStatus {
  private readonly api = inject(Api);
  private readonly uploads = inject(Uploads);
  private readonly store = inject(ClaimsStore);
  private readonly toast = inject(Toast);

  readonly detail = input.required<ClaimDetail>();
  /** Fired after the claim changed (reply sent), so the page reloads it. */
  readonly changed = output<void>();

  protected readonly ATTACH_ACCEPT = `${PDF_ACCEPT},${PHOTO_ACCEPT}`;

  protected readonly claim = computed(() => this.detail().claim);
  protected readonly sent = computed(() => this.claim().statusCode === 'FindingsSent');
  protected readonly infoRequested = computed(() => this.claim().statusCode === 'InfoRequested');
  protected readonly total = computed(() => this.claim().totalSavings ?? sumAmounts(this.detail().findings));

  /** The team's latest question. */
  protected readonly request = computed(
    () =>
      [...this.detail().events]
        .filter((e) => e.eventType === 'InfoRequested')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.message ?? null,
  );

  protected readonly steps = computed(() => {
    const d = this.detail();
    const photos = d.files.filter((f) => f.fileTypeId === FileType.Photo).length;
    const hasEagle = d.files.some((f) => f.fileTypeId === FileType.EagleReport);
    const sent = this.sent();
    const steps: { state: StepState; title: string; sub: string }[] = [
      { state: 'done', title: 'Claim submitted', sub: receivedSummary(hasEagle, photos, d.links.length) },
      { state: 'done', title: 'Team notified', sub: 'Our team was emailed to review' },
      {
        state: sent ? 'done' : 'now',
        title: 'Savings review',
        sub: sent
          ? 'Review complete'
          : this.infoRequested()
            ? 'We need more information from you (see below)'
            : 'We are reviewing your claim',
      },
      { state: sent ? 'done' : 'todo', title: 'Findings', sub: sent ? 'See below' : 'We will send our findings when the review is done' },
    ];
    return steps;
  });

  protected readonly linkRows = computed<LinkRow[]>(() =>
    this.detail().links.map((l) => ({ key: String(l.claimLinkId), url: l.url, label: l.label })),
  );

  /** While info is requested, links are saved straight away (the claim already exists). */
  protected async addLink(link: NewLink) {
    await this.saveLinkChange(() => this.api.addLink(this.claim().claimId, link.url, link.label), 'Link added.', 'The link could not be added.');
  }

  protected async removeLink(row: LinkRow) {
    await this.saveLinkChange(() => this.api.deleteLink(this.claim().claimId, Number(row.key)), 'Link removed.', 'The link could not be removed.');
  }

  private async saveLinkChange(fn: () => Promise<unknown>, done: string, fallback: string) {
    this.busy.set('Saving link…');
    try {
      await fn();
      this.toast.show(done);
      this.changed.emit();
    } catch (e) {
      this.toast.show(problemMessage(e, fallback));
    } finally {
      this.busy.set(null);
    }
  }

  protected readonly reply = signal('');
  protected readonly attachments = signal<File[]>([]);
  protected readonly busy = signal<string | null>(null);
  /** The attachment uploading right now. */
  protected readonly uploading = signal<File | null>(null);

  protected value(e: Event) {
    return (e.target as HTMLTextAreaElement).value;
  }

  protected attach(el: HTMLInputElement) {
    const files = Array.from(el.files ?? []);
    el.value = '';
    const ok = files.filter((f) => {
      const problem = checkFile(f, 'any');
      if (problem) this.toast.show(problem);
      return !problem;
    });
    this.attachments.update((list) => [...list, ...ok]);
  }

  protected unattach(file: File) {
    this.attachments.update((list) => list.filter((f) => f !== file));
  }

  protected async sendReply() {
    const id = this.claim().claimId;
    const files = this.attachments();
    try {
      for (const [i, file] of files.entries()) {
        this.busy.set(`Uploading files (${i} of ${files.length})…`);
        this.uploading.set(file);
        await this.uploads.upload(id, file, isPdf(file) ? FileType.Supporting : FileType.Photo);
        this.attachments.update((list) => list.filter((f) => f !== file)); // a retry skips it
      }
      this.busy.set('Sending…');
      await this.api.provideInfo(id, this.reply().trim() || null);
      this.toast.show('Reply sent. Our team will continue the review.');
      this.reply.set('');
      this.store.reload();
      this.changed.emit();
    } catch (e) {
      this.toast.show(problemMessage(e, 'Your reply could not be sent. Try again.'));
    } finally {
      this.uploading.set(null);
      this.busy.set(null);
    }
  }
}
