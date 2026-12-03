import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ClaimDetail,
  ClaimDetailsRequest,
  Contractor,
  ContractorClaimListItem,
  CreatedId,
  DownloadResponse,
  FileTypeId,
  FindingRequest,
  Invite,
  InviteLookup,
  InviteRequest,
  Me,
  RedeemedInvite,
  StartUploadResponse,
  TeamClaimListItem,
  TeamUser,
} from './models';

/** Thin typed client for roofing-crm-api. Every call returns a promise. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/api`;

  private get<T>(path: string) {
    return firstValueFrom(this.http.get<T>(this.base + path));
  }
  private post<T = void>(path: string, body: unknown = {}) {
    return firstValueFrom(this.http.post<T>(this.base + path, body));
  }
  private put(path: string, body: unknown) {
    return firstValueFrom(this.http.put<void>(this.base + path, body));
  }
  private delete(path: string) {
    return firstValueFrom(this.http.delete<void>(this.base + path));
  }

  me() {
    return this.get<Me>('/me');
  }

  // ----- claims -----
  contractorClaims() {
    return this.get<ContractorClaimListItem[]>('/claims');
  }
  teamClaims() {
    return this.get<TeamClaimListItem[]>('/claims');
  }
  claim(claimId: number) {
    return this.get<ClaimDetail>(`/claims/${claimId}`);
  }
  createClaim(body: ClaimDetailsRequest) {
    return this.post<CreatedId>('/claims', body);
  }
  updateClaim(claimId: number, body: ClaimDetailsRequest) {
    return this.put(`/claims/${claimId}`, body);
  }
  deleteClaim(claimId: number) {
    return this.delete(`/claims/${claimId}`);
  }
  submitClaim(claimId: number) {
    return this.post(`/claims/${claimId}/submit`);
  }
  provideInfo(claimId: number, message: string | null) {
    return this.post(`/claims/${claimId}/provide-info`, { message });
  }
  requestInfo(claimId: number, message: string) {
    return this.post(`/claims/${claimId}/request-info`, { message });
  }
  sendFindings(claimId: number) {
    return this.post(`/claims/${claimId}/send-findings`);
  }

  // ----- findings (team) -----
  addFinding(claimId: number, body: FindingRequest) {
    return this.post<CreatedId>(`/claims/${claimId}/findings`, body);
  }
  deleteFinding(claimId: number, findingId: number) {
    return this.delete(`/claims/${claimId}/findings/${findingId}`);
  }

  // ----- files -----
  startUpload(claimId: number, fileTypeId: FileTypeId, fileName: string, contentType: string) {
    return this.post<StartUploadResponse>(`/claims/${claimId}/files`, { fileTypeId, fileName, contentType });
  }
  completeUpload(claimId: number, claimFileId: number) {
    return this.post(`/claims/${claimId}/files/${claimFileId}/complete`);
  }
  /** inline: a URL the browser shows (previews) rather than downloads. */
  downloadUrl(claimId: number, claimFileId: number, inline = false) {
    return this.get<DownloadResponse>(`/claims/${claimId}/files/${claimFileId}/download${inline ? '?inline=true' : ''}`);
  }
  deleteFile(claimId: number, claimFileId: number) {
    return this.delete(`/claims/${claimId}/files/${claimFileId}`);
  }

  // ----- links (contractor; Draft or InfoRequested) -----
  addLink(claimId: number, url: string, label: string | null) {
    return this.post<CreatedId>(`/claims/${claimId}/links`, { url, label });
  }
  deleteLink(claimId: number, claimLinkId: number) {
    return this.delete(`/claims/${claimId}/links/${claimLinkId}`);
  }

  // ----- contractors and the team (team only) -----
  contractors() {
    return this.get<Contractor[]>('/contractors');
  }
  teamUsers() {
    return this.get<TeamUser[]>('/team-users');
  }
  /** Admin only. Null leaves the company unassigned. */
  setAccountManager(contractorId: number, accountManagerUserId: number | null) {
    return this.put(`/contractors/${contractorId}/account-manager`, { accountManagerUserId });
  }

  // ----- invites -----
  invites() {
    return this.get<Invite[]>('/invites');
  }
  createInvite(body: InviteRequest) {
    return this.post<Invite>('/invites', body);
  }
  resendInvite(invitationId: number) {
    return this.post<Invite>(`/invites/${invitationId}/resend`);
  }
  revokeInvite(invitationId: number) {
    return this.delete(`/invites/${invitationId}`);
  }
  /** Anonymous: works before sign-up. The token goes in the body, not the URL. */
  lookupInvite(token: string) {
    return this.post<InviteLookup>('/invites/lookup', { token });
  }
  /** Signed in, no role needed. Afterwards get a fresh access token. */
  redeemInvite(token: string) {
    return this.post<RedeemedInvite>('/invites/redeem', { token });
  }
}
