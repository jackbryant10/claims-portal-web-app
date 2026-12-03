import { Component, DestroyRef, WritableSignal, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { Api } from '../core/api';
import { ClaimsStore } from '../core/claims-store';
import { ClaimDetail, FileType, FileTypeId } from '../core/models';
import { runPool } from '../core/pool';
import { problemMessage } from '../core/problem';
import { Toast } from '../core/toast';
import { PDF_ACCEPT, PHOTO_ACCEPT, Uploads, checkFile } from '../core/uploads';
import { ClaimLinks, LinkRow, NewLink } from '../shared/claim-links';
import { confirm } from '../shared/dialogs';
import { FileIcon } from '../shared/icons';

/** A link on the form. No `linkId` = added here and saved on submit, like a picked file. */
interface LinkSlot extends LinkRow {
  linkId?: number;
}

/** A document slot. `file` set = picked locally and not uploaded yet. */
interface FileSlot {
  name: string;
  file?: File;
  fileId?: number;
}

interface PhotoSlot extends FileSlot {
  key: string;
  /** Object URL for local files, SAS URL for uploaded ones, null = no preview. */
  url: string | null;
}

/**
 * New claim (no `draft`) or an unsubmitted draft. Submitting creates the draft if
 * needed, uploads anything not uploaded yet, then submits. If an upload fails the
 * draft and the files that made it are kept, so pressing Submit again resumes.
 */
@Component({
  selector: 'app-claim-form',
  imports: [MatFormField, MatInput, MatButton, MatProgressBar, MatProgressSpinner, FileIcon, ClaimLinks],
  templateUrl: './claim-form.html',
})
export class ClaimForm {
  private readonly api = inject(Api);
  private readonly uploads = inject(Uploads);
  private readonly store = inject(ClaimsStore);
  private readonly toast = inject(Toast);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly objectUrls = new Set<string>();
  private seq = 0;

  readonly draft = input<ClaimDetail | null>(null);
  /** Fired after a draft shown by the claim page has been submitted. */
  readonly submitted = output<void>();

  protected readonly PDF_ACCEPT = PDF_ACCEPT;
  protected readonly PHOTO_ACCEPT = PHOTO_ACCEPT;

  protected readonly homeownerName = signal('');
  protected readonly claimNumber = signal('');
  protected readonly eagle = signal<FileSlot | null>(null);
  protected readonly estimate = signal<FileSlot | null>(null);
  protected readonly photos = signal<PhotoSlot[]>([]);
  protected readonly links = signal<LinkSlot[]>([]);
  protected readonly claimId = signal<number | null>(null);
  protected readonly busy = signal<string | null>(null);
  /** Keys of the files uploading right now: 'eagle', 'estimate' or a photo's key. */
  protected readonly uploading = signal<ReadonlySet<string>>(new Set());
  /**
   * The PDF card whose file picker is open or still handing over the file. Windows can take a
   * while after "Open" (OneDrive files download first), so the card shows a spinner until then.
   */
  protected readonly picking = signal<'eagle' | 'estimate' | null>(null);

  /** What Submit still needs. The Eagle report and links are optional. */
  protected readonly missing = computed(() => {
    const m: string[] = [];
    if (!this.homeownerName().trim()) m.push('homeowner name');
    if (!this.claimNumber().trim()) m.push('claim number');
    if (!this.estimate()) m.push('insurance estimate');
    if (!this.photos().length) m.push('at least one photo');
    return m;
  });
  protected readonly canSubmit = computed(() => !this.busy() && this.missing().length === 0);

  constructor() {
    effect(() => {
      const d = this.draft();
      untracked(() => this.init(d));
    });
    inject(DestroyRef).onDestroy(() => this.revokeAll());
  }

  protected value(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  // ----- files -----

  protected openPicker(key: 'eagle' | 'estimate', el: HTMLInputElement) {
    this.picking.set(key);
    el.click();
  }

  protected pickPdf(slot: WritableSignal<FileSlot | null>, el: HTMLInputElement) {
    this.picking.set(null);
    const file = el.files?.[0];
    el.value = '';
    if (!file) return;
    const problem = checkFile(file, 'pdf');
    if (problem) return this.toast.show(problem);
    slot.set({ name: file.name, file });
  }

  protected addPhotos(el: HTMLInputElement) {
    const files = Array.from(el.files ?? []);
    el.value = '';
    const added: PhotoSlot[] = [];
    for (const file of files) {
      const problem = checkFile(file, 'photo');
      if (problem) {
        this.toast.show(problem);
        continue;
      }
      const url = URL.createObjectURL(file);
      this.objectUrls.add(url);
      added.push({ key: `l${++this.seq}`, name: file.name, file, url });
    }
    this.photos.update((list) => [...list, ...added]);
  }

  protected async removePhoto(p: PhotoSlot) {
    const id = this.claimId();
    if (p.fileId !== undefined && id !== null) {
      try {
        await this.api.deleteFile(id, p.fileId);
      } catch (e) {
        return this.toast.show(problemMessage(e, 'The photo could not be removed.'));
      }
    }
    if (p.file && p.url) this.revoke(p.url);
    this.photos.update((list) => list.filter((x) => x.key !== p.key));
  }

  protected noPreview(p: PhotoSlot) {
    this.photos.update((list) => list.map((x) => (x.key === p.key ? { ...x, url: null } : x)));
  }

  // ----- links -----

  protected addLink(link: NewLink) {
    this.links.update((list) => [...list, { key: `k${++this.seq}`, ...link }]);
  }

  protected async removeLink(row: LinkRow) {
    const slot = this.links().find((l) => l.key === row.key);
    const id = this.claimId();
    if (slot?.linkId !== undefined && id !== null) {
      try {
        await this.api.deleteLink(id, slot.linkId);
      } catch (e) {
        return this.toast.show(problemMessage(e, 'The link could not be removed.'));
      }
    }
    this.links.update((list) => list.filter((l) => l.key !== row.key));
  }

  // ----- submit / delete -----

  protected async submit() {
    if (!this.canSubmit()) return;
    const d = this.draft();
    const body = {
      homeownerName: this.homeownerName().trim(),
      claimNumber: this.claimNumber().trim(),
      insuranceCarrier: d?.claim.insuranceCarrier ?? null,
      propertyAddress: d?.claim.propertyAddress ?? null,
    };

    let id = this.claimId();
    try {
      this.busy.set('Saving claim…');
      if (id === null) {
        id = (await this.api.createClaim(body)).id;
        this.claimId.set(id);
        this.store.reload(); // the draft shows in the sidebar, in case an upload fails
      } else {
        await this.api.updateClaim(id, body);
      }

      const claimId = id;
      const single = (key: string, slot: WritableSignal<FileSlot | null>, type: FileTypeId) => {
        const s = slot();
        return s?.file
          ? [() => this.tracked(key, async () => slot.set({ name: s.name, fileId: await this.uploads.upload(claimId, s.file!, type) }))]
          : [];
      };
      const tasks = [
        ...single('eagle', this.eagle, FileType.EagleReport),
        ...single('estimate', this.estimate, FileType.InsuranceEstimate),
        ...this.photos()
          .filter((p) => p.file)
          .map((p) => () =>
            this.tracked(p.key, async () => {
              const fileId = await this.uploads.upload(claimId, p.file!, FileType.Photo);
              this.photos.update((list) => list.map((x) => (x.key === p.key ? { ...x, file: undefined, fileId } : x)));
            }),
          ),
        ...this.links()
          .filter((l) => l.linkId === undefined)
          .map((l) => async () => {
            const linkId = (await this.api.addLink(claimId, l.url, l.label)).id;
            this.links.update((list) => list.map((x) => (x.key === l.key ? { ...x, linkId } : x)));
          }),
      ];
      if (tasks.length) {
        this.busy.set(`Uploading files (0 of ${tasks.length})…`);
        await runPool(tasks, 3, (done) => this.busy.set(`Uploading files (${done} of ${tasks.length})…`));
      }

      this.busy.set('Submitting…');
      await this.api.submitClaim(claimId);
      this.toast.show('Claim submitted. Our team has been notified.');
      await this.store.reload();
      if (d) this.submitted.emit();
      else await this.router.navigate(['/claims', claimId]);
    } catch (e) {
      this.toast.show(problemMessage(e, 'The claim could not be submitted. Try again.'));
    } finally {
      this.busy.set(null);
    }
  }

  /** Runs an upload with `key` marked as uploading, so its spinner shows. */
  private async tracked(key: string, upload: () => Promise<void>) {
    this.uploading.update((keys) => new Set(keys).add(key));
    try {
      await upload();
    } finally {
      this.uploading.update((keys) => {
        const next = new Set(keys);
        next.delete(key);
        return next;
      });
    }
  }

  protected async deleteDraft() {
    const id = this.claimId();
    if (id === null) return;
    const ok = await confirm(this.dialog, {
      title: 'Delete this draft?',
      message: 'The draft and any files uploaded to it will be removed.',
      confirm: 'Delete draft',
    });
    if (!ok) return;
    try {
      await this.api.deleteClaim(id);
      this.toast.show('Draft deleted.');
      await this.store.reload();
      this.init(null);
      await this.router.navigate(['/claims/new']);
    } catch (e) {
      this.toast.show(problemMessage(e, 'The draft could not be deleted.'));
    }
  }

  // ----- state -----

  private init(d: ClaimDetail | null) {
    this.revokeAll();
    this.claimId.set(d?.claim.claimId ?? null);
    this.homeownerName.set(d?.claim.homeownerName ?? '');
    this.claimNumber.set(d?.claim.claimNumber ?? '');
    const files = d?.files ?? [];
    const one = (type: FileTypeId): FileSlot | null => {
      const f = files.find((x) => x.fileTypeId === type);
      return f ? { name: f.originalFileName, fileId: f.claimFileId } : null;
    };
    this.eagle.set(one(FileType.EagleReport));
    this.estimate.set(one(FileType.InsuranceEstimate));
    this.photos.set(
      files
        .filter((f) => f.fileTypeId === FileType.Photo)
        .map((f) => ({ key: `s${f.claimFileId}`, name: f.originalFileName, fileId: f.claimFileId, url: null })),
    );
    this.links.set(
      (d?.links ?? []).map((l) => ({ key: `s${l.claimLinkId}`, url: l.url, label: l.label, linkId: l.claimLinkId })),
    );
    if (d) this.loadPreviews(d.claim.claimId);
  }

  private async loadPreviews(claimId: number) {
    await Promise.allSettled(
      this.photos().map(async (p) => {
        const { url } = await this.api.downloadUrl(claimId, p.fileId!);
        if (this.claimId() !== claimId) return;
        this.photos.update((list) => list.map((x) => (x.key === p.key ? { ...x, url } : x)));
      }),
    );
  }

  private revoke(url: string) {
    URL.revokeObjectURL(url);
    this.objectUrls.delete(url);
  }

  private revokeAll() {
    this.objectUrls.forEach((u) => URL.revokeObjectURL(u));
    this.objectUrls.clear();
  }
}
