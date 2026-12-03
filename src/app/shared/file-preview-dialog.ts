import { Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose, MatDialogContent, MatDialogTitle } from '@angular/material/dialog';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { problemMessage } from '../core/problem';
import { Toast } from '../core/toast';

export interface FilePreviewData {
  fileName: string;
  contentType: string;
  /**
   * A short-lived URL for the file. inline: true for one the browser shows (the preview),
   * false for one it downloads.
   */
  getUrl: (inline: boolean) => Promise<string>;
}

/** Shows a PDF or photo inside the app, with a Download button. Opened by {@link openFilePreview}. */
@Component({
  imports: [MatDialogTitle, MatDialogContent, MatDialogClose, MatButton],
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      height: 100%;
    }
    .head {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .head h2 {
      flex: 1;
      min-width: 0;
    }
    mat-dialog-content.body {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      max-height: none;
      padding: 0 24px 24px;
      overflow: auto;
    }
    iframe {
      width: 100%;
      height: 100%;
      border: 0;
    }
    img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
  `,
  template: `
    <div class="head" style="padding-right: 16px">
      <h2 mat-dialog-title class="ellipsis">{{ data.fileName }}</h2>
      <button mat-stroked-button class="sm" type="button" [disabled]="downloading()" (click)="download()">Download</button>
      <button mat-stroked-button class="sm" type="button" mat-dialog-close aria-label="Close preview">Close</button>
    </div>
    <mat-dialog-content class="body">
      @if (failed()) {
        <div class="sub">{{ failed() }}</div>
      } @else if (url(); as u) {
        @if (isPdf) {
          <iframe [src]="u" [title]="data.fileName"></iframe>
        } @else {
          <img [src]="rawUrl()" [alt]="data.fileName" (error)="cantShow()" />
        }
      } @else {
        <div class="sub">Loading…</div>
      }
    </mat-dialog-content>
  `,
})
export class FilePreviewDialog {
  protected readonly data = inject<FilePreviewData>(MAT_DIALOG_DATA);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly toast = inject(Toast);

  protected readonly isPdf = this.data.contentType.toLowerCase() === 'application/pdf';
  protected readonly rawUrl = signal<string | null>(null);
  /** The iframe needs a trusted URL; it only ever holds a storage URL that the API gave us. */
  protected readonly url = signal<SafeResourceUrl | null>(null);
  protected readonly failed = signal<string | null>(null);
  protected readonly downloading = signal(false);

  constructor() {
    this.load();
  }

  private async load() {
    try {
      const u = await this.data.getUrl(true);
      this.rawUrl.set(u);
      this.url.set(this.sanitizer.bypassSecurityTrustResourceUrl(u));
    } catch (e) {
      this.failed.set(problemMessage(e, 'The file could not be opened.'));
    }
  }

  /** Photos the browser can't decode (HEIC in most browsers). */
  protected cantShow() {
    this.failed.set("This file can't be shown in the browser. Use Download to open it on your computer.");
  }

  protected async download() {
    this.downloading.set(true);
    try {
      // The URL is sent as an attachment, so the browser saves the file and this page stays put.
      window.location.href = await this.data.getUrl(false);
    } catch (e) {
      this.toast.show(problemMessage(e, 'The file could not be downloaded.'));
    } finally {
      this.downloading.set(false);
    }
  }
}

export function openFilePreview(dialog: MatDialog, data: FilePreviewData) {
  dialog.open(FilePreviewDialog, {
    data,
    width: '92vw',
    maxWidth: '1100px',
    height: '90vh',
    autoFocus: false,
  });
}
