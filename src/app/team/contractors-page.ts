import { Clipboard } from '@angular/cdk/clipboard';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';
import { Api } from '../core/api';
import { Contractor, Invite, TeamUser } from '../core/models';
import { problemMessage } from '../core/problem';
import { Session } from '../core/session';
import { Toast } from '../core/toast';
import { openInviteDialog } from '../invites/invite-dialog';
import { confirm } from '../shared/dialogs';

/**
 * /contractors (team). A reviewer sees the companies they manage and their open invites; an admin
 * sees every company, can reassign them, and can invite team members.
 */
@Component({
  imports: [DatePipe, MatButton, MatFormField, MatSelect, MatOption],
  templateUrl: './contractors-page.html',
})
export class ContractorsPage {
  private readonly api = inject(Api);
  private readonly dialog = inject(MatDialog);
  private readonly toast = inject(Toast);
  private readonly clipboard = inject(Clipboard);
  protected readonly session = inject(Session);

  protected readonly contractors = signal<Contractor[]>([]);
  protected readonly invites = signal<Invite[]>([]);
  protected readonly teamUsers = signal<TeamUser[]>([]);
  protected readonly loaded = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  protected readonly isAdmin = this.session.isAdmin;
  protected readonly unassigned = computed(() => this.contractors().filter((c) => c.accountManagerUserId == null).length);

  constructor() {
    this.load();
  }

  private async load() {
    try {
      const [contractors, invites, teamUsers] = await Promise.all([
        this.api.contractors(),
        this.api.invites(),
        this.isAdmin() ? this.api.teamUsers() : Promise.resolve([]),
      ]);
      this.contractors.set(contractors);
      this.invites.set(invites);
      this.teamUsers.set(teamUsers);
      this.error.set(null);
    } catch (e) {
      this.error.set(problemMessage(e, 'Contractors could not be loaded.'));
    } finally {
      this.loaded.set(true);
    }
  }

  protected async invite(contractorId?: number) {
    const created = await openInviteDialog(this.dialog, {
      contractors: this.contractors().filter((c) => c.isActive),
      teamUsers: this.teamUsers(),
      isAdmin: this.isAdmin(),
      meUserId: this.session.me()!.userId,
      contractorId,
    });
    if (created) await this.load();   // a new company or invite to show
  }

  protected async resend(i: Invite) {
    await this.act(async () => {
      const r = await this.api.resendInvite(i.invitationId);
      if (r.emailSent) {
        this.toast.show(`Invite resent to ${i.email}.`);
      } else {
        this.clipboard.copy(r.inviteUrl ?? '');
        this.toast.show("The email didn't go out. The new link is copied: send it yourself.");
      }
    }, 'The invite could not be resent.');
  }

  /** The link stops working; the person can be invited again later. */
  protected async revoke(i: Invite) {
    const ok = await confirm(this.dialog, {
      title: 'Revoke this invite?',
      message: `The link sent to ${i.email} will stop working. You can invite them again later.`,
      confirm: 'Revoke invite',
    });
    if (!ok) return;
    await this.act(async () => {
      await this.api.revokeInvite(i.invitationId);
      this.toast.show('Invite revoked.');
    }, 'The invite could not be revoked.');
  }

  /** Admin: hand the company (and its claims) to another team member, or leave it unassigned. */
  protected async reassign(c: Contractor, userId: number | null) {
    if (userId === c.accountManagerUserId) return;
    const to = userId == null ? null : this.teamUsers().find((u) => u.userId === userId);
    const ok = await confirm(this.dialog, {
      title: `Reassign ${c.name}?`,
      message: to
        ? `${to.displayName || to.email} will see and review all of ${c.name}'s claims. Open claims assigned to someone who loses access become unassigned.`
        : `${c.name} will be unassigned, so only admins will see its claims.`,
      confirm: 'Reassign',
    });
    if (!ok) {
      this.contractors.update((list) => [...list]);   // put the select back
      return;
    }
    await this.act(async () => {
      await this.api.setAccountManager(c.contractorId, userId);
      this.toast.show(`${c.name} reassigned.`);
    }, 'The company could not be reassigned.');
  }

  protected inviteTarget(i: Invite) {
    return i.role === 'Contractor' ? (i.contractorName ?? 'Contractor') : `${i.role} (team)`;
  }

  /** Runs a change, then reloads the page data. */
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
