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

export interface ClaimDetail {
  claim: ClaimHeader;
  files: ClaimFileItem[];
  findings: FindingItem[];
  events: ClaimEventItem[];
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
