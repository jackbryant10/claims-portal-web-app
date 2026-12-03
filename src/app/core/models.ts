// Shapes returned by roofing-crm-api (System.Text.Json web defaults: camelCase).
// Dates are ISO-8601 UTC strings.

export type Role = 'Contractor' | 'Reviewer' | 'Admin';

export interface Me {
  userId: number;
  email: string | null;
  displayName: string | null;
  role: Role;
  contractorId: number | null;
}

/** dbo.ClaimStatus codes. */
export type StatusCode = 'Draft' | 'Submitted' | 'InReview' | 'InfoRequested' | 'FindingsSent';

/** dbo.FileType ids. */
export const FileType = {
  EagleReport: 1,
  InsuranceEstimate: 2,
  Photo: 3,
  Supporting: 4,
} as const;
export type FileTypeId = (typeof FileType)[keyof typeof FileType];

export interface ClaimListItem {
  claimId: number;
  homeownerName: string;
  claimNumber: string;
  insuranceCarrier: string | null;
  statusId: number;
  statusCode: StatusCode;
  statusName: string;
  lastUpdatedAt: string;
  totalSavings: number | null;
}

export interface ContractorClaimListItem extends ClaimListItem {
  createdAt: string;
  submittedAt: string | null;
  findingsSentAt: string | null;
  submittedByName: string | null;
}

export interface TeamClaimListItem extends ClaimListItem {
  contractorId: number;
  contractorName: string;
  assignedToUserId: number | null;
  assignedToName: string | null;
  submittedAt: string | null;
  photoCount: number;
  findingCount: number;
}

export interface ClaimHeader {
  claimId: number;
  contractorId: number;
  contractorName: string;
  homeownerName: string;
  claimNumber: string;
  insuranceCarrier: string | null;
  propertyAddress: string | null;
  statusId: number;
  statusCode: StatusCode;
  statusName: string;
  submittedByUserId: number;
  submittedByName: string | null;
  assignedToUserId: number | null;
  assignedToName: string | null;
  createdAt: string;
  submittedAt: string | null;
  findingsSentAt: string | null;
  lastUpdatedAt: string;
  totalSavings: number | null;
}

export interface ClaimFileItem {
  claimFileId: number;
  fileTypeId: FileTypeId;
  fileTypeCode: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number | null;
  uploadedAt: string | null;
  uploadedByName: string | null;
}

export interface FindingItem {
  findingId: number;
  description: string;
  /** null = pricing pending. */
  amount: number | null;
  itemType: string | null;
  existingQty: number | null;
  correctedQty: number | null;
  unit: string | null;
  unitPrice: number | null;
  priority: number | null;
  evidence: string | null;
  verifyNote: string | null;
  source: string;
  sortOrder: number;
  createdAt: string;
  createdByName: string | null;
}

export interface ClaimEventItem {
  claimEventId: number;
  eventType: string;
  fromStatusId: number | null;
  toStatusId: number | null;
  message: string | null;
  isInternal: boolean;
  createdAt: string;
  actorName: string | null;
}

/** A web link the contractor attached (a shared PDF, folder or photo album). */
export interface ClaimLinkItem {
  claimLinkId: number;
  url: string;
  label: string | null;
  createdAt: string;
  addedByName: string | null;
}

export interface ClaimDetail {
  claim: ClaimHeader;
  files: ClaimFileItem[];
  findings: FindingItem[];
  events: ClaimEventItem[];
  links: ClaimLinkItem[];
}

export interface ClaimDetailsRequest {
  homeownerName: string;
  claimNumber: string;
  insuranceCarrier: string | null;
  propertyAddress: string | null;
}

export interface FindingRequest {
  description: string;
  amount: number | null;
  itemType?: string | null;
  existingQty?: number | null;
  correctedQty?: number | null;
  unit?: string | null;
  unitPrice?: number | null;
  priority?: number | null;
  evidence?: string | null;
  verifyNote?: string | null;
  sortOrder?: number | null;
}

export interface CreatedId {
  id: number;
}

export interface StartUploadResponse {
  claimFileId: number;
  uploadUrl: string;
  expiresAt: string;
  requiredHeaders: Record<string, string>;
}

export interface DownloadResponse {
  url: string;
  expiresAt: string;
}

// ----- contractors and the team -----

export interface Contractor {
  contractorId: number;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  /** The team member who manages the company; null = unassigned (admins only see it). */
  accountManagerUserId: number | null;
  accountManagerName: string | null;
  userCount: number;
  claimCount: number;
}

export interface TeamUser {
  userId: number;
  email: string | null;
  displayName: string | null;
  role: Role;
}

// ----- invites -----

/**
 * Contractor invites need exactly one of contractorId (existing company) or companyName (new
 * company). Reviewer/Admin invites (admins only) need neither.
 */
export interface InviteRequest {
  email: string;
  name: string | null;
  role: Role;
  contractorId: number | null;
  companyName: string | null;
  /** New company only; admins may pick who manages it (default: themselves). */
  accountManagerUserId: number | null;
}

export interface Invite {
  invitationId: number;
  email: string;
  name: string | null;
  role: Role;
  contractorId: number | null;
  contractorName: string | null;
  invitedByName: string | null;
  createdAt: string;
  expiresAt: string;
  isExpired: boolean;
  /** Create and resend only. */
  inviteUrl?: string | null;
  /** Create and resend only. */
  emailSent?: boolean | null;
}

/** What /join shows before sign-up. */
export interface InviteLookup {
  email: string;
  name: string | null;
  role: Role;
  companyName: string | null;
  invitedByName: string | null;
  expiresAt: string;
}

export interface RedeemedInvite {
  role: Role;
  contractorId: number | null;
}
