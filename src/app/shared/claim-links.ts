import { Component, input, output, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { linkHost, linkText, normalizeUrl } from '../core/links';
import { LinkIcon } from './icons';

/** A link as listed: saved (from the API) or picked locally and not saved yet. */
export interface LinkRow {
  key: string;
  url: string;
  label: string | null;
}

export interface NewLink {
  url: string;
  label: string | null;
}

/**
 * The links on a claim: each opens in a new tab. With `editable`, also an "Add link" form and
 * remove buttons; the parent decides whether a change is saved now or on submit.
 */
@Component({
  selector: 'app-claim-links',
  imports: [MatButton, MatFormField, MatInput, LinkIcon],
  template: `
    @for (l of links(); track l.key) {
      <div class="row" style="padding: 8px 0">
        <app-link-icon />
        <div class="grow">
          <a class="t ellipsis" style="display: block; color: var(--acc)" [href]="l.url" target="_blank"
            rel="noopener noreferrer">{{ text(l) }}</a>
          <div class="sub ellipsis">{{ host(l.url) }}</div>
        </div>
        @if (editable()) {
          <button class="x" type="button" [attr.aria-label]="'Remove link ' + text(l)" [disabled]="disabled()"
            (click)="remove.emit(l)">×</button>
        }
      </div>
    }
    @if (editable()) {
      <form class="row wrapline" style="align-items: flex-start; margin-top: 6px" (submit)="$event.preventDefault(); submit()">
        <mat-form-field style="flex: 2 1 260px">
          <input matInput maxlength="2000" autocomplete="off" aria-label="Link address" [disabled]="disabled()"
            placeholder="Paste a link, e.g. https://drive.google.com/…" [value]="url()" (input)="setUrl($event)" />
        </mat-form-field>
        <mat-form-field style="flex: 1 1 160px">
          <input matInput maxlength="200" autocomplete="off" aria-label="Link label (optional)" [disabled]="disabled()"
            placeholder="Label (optional)" [value]="label()" (input)="label.set(value($event))" />
        </mat-form-field>
        <button mat-stroked-button type="submit" [disabled]="disabled() || !url().trim()">Add link</button>
      </form>
      @if (error(); as err) {
        <div class="sub warn" role="alert">{{ err }}</div>
      }
    }
  `,
})
export class ClaimLinks {
  readonly links = input.required<LinkRow[]>();
  readonly editable = input(false);
  readonly disabled = input(false);
  readonly add = output<NewLink>();
  readonly remove = output<LinkRow>();

  protected readonly url = signal('');
  protected readonly label = signal('');
  protected readonly error = signal<string | null>(null);

  protected readonly text = linkText;
  protected readonly host = linkHost;

  protected value(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  protected setUrl(e: Event) {
    this.url.set(this.value(e));
    this.error.set(null);
  }

  protected submit() {
    const url = normalizeUrl(this.url());
    if (!url) {
      this.error.set('That doesn’t look like a web address. Paste the full link, e.g. https://drive.google.com/…');
      return;
    }
    if (this.links().some((l) => l.url === url)) {
      this.error.set('That link is already attached.');
      return;
    }
    this.add.emit({ url, label: this.label().trim() || null });
    this.url.set('');
    this.label.set('');
  }
}
