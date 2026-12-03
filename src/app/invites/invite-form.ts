import { InviteRequest, Role } from '../core/models';

/** What the invite dialog collects. */
export interface InviteForm {
  email: string;
  name: string;
  role: Role;
  /** Contractor invites: join an existing company or create a new one. */
  companyMode: 'existing' | 'new';
  contractorId: number | null;
  companyName: string;
  /** Admins creating a company: who manages it. */
  accountManagerUserId: number | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Turns the dialog into an API request, or says what to fix. Mirrors the API's rules so the
 * common mistakes are caught before a round trip; the API still has the final say.
 */
export function toInviteRequest(f: InviteForm, isAdmin: boolean): { request: InviteRequest } | { error: string } {
  const email = f.email.trim();
  if (!EMAIL.test(email)) return { error: 'Enter a valid email address.' };
  if (email.length > 256) return { error: 'The email address is too long.' };

  const name = f.name.trim() || null;
  if (name && name.length > 200) return { error: 'The name must be 200 characters or fewer.' };

  if (f.role !== 'Contractor') {
    if (!isAdmin) return { error: 'Only admins can invite team members.' };
    // Shown in "Managed by" and on claims; Auth0 sign-up doesn't ask for one.
    if (!name) return { error: "Enter their name: it's how the team will see them in the app." };
    return { request: { email, name, role: f.role, contractorId: null, companyName: null, accountManagerUserId: null } };
  }

  if (f.companyMode === 'existing') {
    if (f.contractorId == null) return { error: 'Choose the company they work for.' };
    return {
      request: { email, name, role: 'Contractor', contractorId: f.contractorId, companyName: null, accountManagerUserId: null },
    };
  }

  const companyName = f.companyName.trim();
  if (!companyName) return { error: 'Enter the new company name.' };
  if (companyName.length > 200) return { error: 'The company name must be 200 characters or fewer.' };
  return {
    request: {
      email,
      name,
      role: 'Contractor',
      contractorId: null,
      companyName,
      // Reviewers' new companies are always theirs; the API decides.
      accountManagerUserId: isAdmin ? f.accountManagerUserId : null,
    },
  };
}
