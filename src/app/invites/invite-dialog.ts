import { Clipboard } from '@angular/cdk/clipboard';
import { Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';
import { firstValueFrom } from 'rxjs';
import { Api } from '../core/api';
import { Contractor, Invite, TeamUser } from '../core/models';
import { problemMessage } from '../core/problem';
import { Toast } from '../core/toast';
import { InviteForm, toInviteRequest } from './invite-form';

export interface InviteDialogData {
  /** Companies the caller can invite into (a reviewer's own; all for admins). */
  contractors: Contractor[];
  /** Admins only: account managers to choose from. */
  teamUsers: TeamUser[];
  isAdmin: boolean;
  meUserId: number;
  /** Start with this company selected (the "Invite user" button on a company row). */
  contractorId?: number;
}

/**
 * Invite a contractor (into an existing company or a new one) or, for admins, a team member.
 * After sending it shows the link, so it can be shared another way if the email didn't go out.
 * Closes with the created invite, or undefined.
 */
@Component({
  imports: [
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatButton,
    MatButtonToggleGroup,
    MatButtonToggle,
    MatFormField,
    MatInput,
    MatSelect,
    MatOption,
  ],
  template: `
    @if (sent(); as invite) {
      <h2 mat-dialog-title>{{ invite.emailSent ? 'Invite sent' : 'Invite created' }}</h2>
      <mat-dialog-content class="stack">
        @if (invite.emailSent) {
          <div class="sub">We emailed <b>{{ invite.email }}</b> a link to create their account.</div>
        } @else {
          <div class="hint warn">
            The email to {{ invite.email }} didn't go out. Send them this link yourself.
          </div>
        }
        <label class="f">
          Sign-up link
          <mat-form-field>
            <input matInput readonly [value]="invite.inviteUrl" (focus)="$any($event.target).select()" />
          </mat-form-field>
        </label>
        <div class="sub">It works once, for {{ invite.email }} only, and expires in 7 days.</div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button class="sm" type="button" (click)="copy(invite.inviteUrl!)">Copy link</button>
        <button mat-flat-button class="sm" type="button" (click)="ref.close(invite)">Done</button>
      </mat-dialog-actions>
    } @else {
      <h2 mat-dialog-title>{{ form().role === 'Contractor' ? 'Invite a contractor' : 'Invite a team member' }}</h2>
      <mat-dialog-content class="stack">
        @if (data.isAdmin) {
          <mat-button-toggle-group class="seg" aria-label="Who are you inviting?" hideSingleSelectionIndicator
            [value]="form().role" (change)="set('role', $event.value)">
            <mat-button-toggle value="Contractor">Contractor</mat-button-toggle>
            <mat-button-toggle value="Reviewer">Reviewer</mat-button-toggle>
            <mat-button-toggle value="Admin">Admin</mat-button-toggle>
          </mat-button-toggle-group>
        }

        <div class="two">
          <label class="f">
            Email
            <mat-form-field>
              <input matInput type="email" maxlength="256" autocomplete="off" placeholder="name@company.com"
                [value]="form().email" (input)="set('email', value($event))" cdkFocusInitial />
            </mat-form-field>
          </label>
          <label class="f">
            {{ form().role === 'Contractor' ? 'Name (recommended)' : 'Name' }}
            <mat-form-field>
              <input matInput maxlength="200" autocomplete="off" placeholder="How they'll appear in the app"
                [value]="form().name" (input)="set('name', value($event))" />
            </mat-form-field>
          </label>
        </div>

        @if (form().role === 'Contractor') {
          <mat-button-toggle-group class="seg" aria-label="Company" hideSingleSelectionIndicator
            [value]="form().companyMode" (change)="set('companyMode', $event.value)">
            <mat-button-toggle value="existing" [disabled]="!data.contractors.length">Existing company</mat-button-toggle>
            <mat-button-toggle value="new">New company</mat-button-toggle>
          </mat-button-toggle-group>

          @if (form().companyMode === 'existing') {
            <label class="f">
              Company
              <mat-form-field>
                <mat-select placeholder="Choose a company" [value]="form().contractorId"
                  (selectionChange)="set('contractorId', $event.value)">
                  @for (c of data.contractors; track c.contractorId) {
                    <mat-option [value]="c.contractorId">{{ c.name }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
            </label>
          } @else {
            <div class="two">
              <label class="f">
                New company name
                <mat-form-field>
                  <input matInput maxlength="200" autocomplete="off" placeholder="e.g. Smith Roofing LLC"
                    [value]="form().companyName" (input)="set('companyName', value($event))" />
                </mat-form-field>
              </label>
              @if (data.isAdmin) {
                <label class="f">
                  Managed by
                  <mat-form-field>
                    <mat-select [value]="form().accountManagerUserId"
                      (selectionChange)="set('accountManagerUserId', $event.value)">
                      @for (u of data.teamUsers; track u.userId) {
                        <mat-option [value]="u.userId">{{ u.displayName || u.email }}{{ u.userId === data.meUserId ? ' (you)' : '' }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                </label>
              }
            </div>
            @if (!data.isAdmin) {
              <div class="sub">The new company will be assigned to you.</div>
            }
          }
        }

        @if (error(); as err) {
          <div class="sub warn" role="alert">{{ err }}</div>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-stroked-button class="sm" type="button" [disabled]="busy()" (click)="ref.close()">Cancel</button>
        <button mat-flat-button class="sm" type="button" [disabled]="busy()" (click)="send()">
          {{ busy() ? 'Sending…' : 'Send invite' }}
        </button>
      </mat-dialog-actions>
    }
  `,
})
export class InviteDialog {
  protected readonly data = inject<InviteDialogData>(MAT_DIALOG_DATA);
  protected readonly ref = inject(MatDialogRef<InviteDialog, Invite>);
  private readonly api = inject(Api);
  private readonly toast = inject(Toast);
  private readonly clipboard = inject(Clipboard);

  protected readonly form = signal<InviteForm>({
    email: '',
    name: '',
    role: 'Contractor',
    companyMode: this.data.contractors.length ? 'existing' : 'new',
    contractorId: this.data.contractorId ?? (this.data.contractors.length === 1 ? this.data.contractors[0].contractorId : null),
    companyName: '',
    accountManagerUserId: this.data.meUserId,
  });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sent = signal<Invite | null>(null);

  protected value(e: Event) {
    return (e.target as HTMLInputElement).value;
  }

  protected set<K extends keyof InviteForm>(key: K, value: InviteForm[K]) {
    this.form.update((f) => ({ ...f, [key]: value }));
    this.error.set(null);
  }

  protected async send() {
    const result = toInviteRequest(this.form(), this.data.isAdmin);
    if ('error' in result) return this.error.set(result.error);

    this.busy.set(true);
    try {
      this.sent.set(await this.api.createInvite(result.request));
    } catch (e) {
      this.error.set(problemMessage(e, 'The invite could not be sent.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected copy(url: string) {
    this.toast.show(this.clipboard.copy(url) ? 'Link copied.' : 'Copy the link from the box above.');
  }
}

export function openInviteDialog(dialog: MatDialog, data: InviteDialogData): Promise<Invite | undefined> {
  return firstValueFrom(dialog.open(InviteDialog, { data, width: '600px', maxWidth: 'calc(100vw - 32px)' }).afterClosed());
}
