import { Component, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { firstValueFrom } from 'rxjs';

export interface ConfirmData {
  title: string;
  message: string;
  confirm: string;
}

@Component({
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button class="sm" [mat-dialog-close]="false">Cancel</button>
      <button mat-flat-button class="sm" [mat-dialog-close]="true" cdkFocusInitial>{{ data.confirm }}</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialog {
  protected readonly data = inject<ConfirmData>(MAT_DIALOG_DATA);
}

export interface MessageData {
  title: string;
  label: string;
  placeholder: string;
  send: string;
}

/** Asks for a required message; closes with the trimmed text, or undefined. */
@Component({
  imports: [MatDialogTitle, MatDialogContent, MatDialogActions, MatDialogClose, MatButton, MatFormField, MatInput],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>
      <label class="f">
        {{ data.label }}
        <mat-form-field>
          <textarea matInput rows="5" maxlength="2000" [placeholder]="data.placeholder" [value]="text()"
            (input)="text.set($any($event.target).value)" cdkFocusInitial></textarea>
        </mat-form-field>
      </label>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-stroked-button class="sm" mat-dialog-close>Cancel</button>
      <button mat-flat-button class="sm" [disabled]="!text().trim()" (click)="send()">{{ data.send }}</button>
    </mat-dialog-actions>
  `,
})
export class MessageDialog {
  protected readonly data = inject<MessageData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<MessageDialog, string>);
  protected readonly text = signal('');

  protected send() {
    if (this.text().trim()) this.ref.close(this.text().trim());
  }
}

export function confirm(dialog: MatDialog, data: ConfirmData): Promise<boolean> {
  return firstValueFrom(dialog.open(ConfirmDialog, { data, width: '440px' }).afterClosed()).then((r) => r === true);
}

export function askMessage(dialog: MatDialog, data: MessageData): Promise<string | undefined> {
  return firstValueFrom(dialog.open(MessageDialog, { data, width: '520px' }).afterClosed());
}
