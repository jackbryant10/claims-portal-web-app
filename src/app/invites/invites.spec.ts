import { HttpErrorResponse } from '@angular/common/http';
import { InviteForm, toInviteRequest } from './invite-form';
import { joinPath, redeemFailure, signedInState } from './join-state';

const form = (over: Partial<InviteForm> = {}): InviteForm => ({
  email: 'pat@smithroofing.com',
  name: '',
  role: 'Contractor',
  companyMode: 'existing',
  contractorId: 7,
  companyName: '',
  accountManagerUserId: 3,
  ...over,
});

describe('toInviteRequest', () => {
  it('invites into an existing company', () => {
    expect(toInviteRequest(form({ name: '  Pat  ' }), false)).toEqual({
      request: { email: 'pat@smithroofing.com', name: 'Pat', role: 'Contractor', contractorId: 7, companyName: null, accountManagerUserId: null },
    });
  });

  it('creates a new company; only admins choose its manager', () => {
    const f = form({ companyMode: 'new', companyName: ' Smith Roofing ', contractorId: 7 });
    const asReviewer = toInviteRequest(f, false);
    const asAdmin = toInviteRequest(f, true);
    expect(asReviewer).toMatchObject({ request: { contractorId: null, companyName: 'Smith Roofing', accountManagerUserId: null } });
    expect(asAdmin).toMatchObject({ request: { companyName: 'Smith Roofing', accountManagerUserId: 3 } });
  });

  it('asks for what is missing', () => {
    expect(toInviteRequest(form({ email: 'not-an-email' }), false)).toEqual({ error: 'Enter a valid email address.' });
    expect(toInviteRequest(form({ contractorId: null }), false)).toEqual({ error: 'Choose the company they work for.' });
    expect(toInviteRequest(form({ companyMode: 'new', companyName: '  ' }), false)).toEqual({ error: 'Enter the new company name.' });
  });

  it('lets only admins invite team members, with no company', () => {
    expect(toInviteRequest(form({ role: 'Reviewer' }), false)).toEqual({ error: 'Only admins can invite team members.' });
    expect(toInviteRequest(form({ role: 'Reviewer', name: 'Sam Reviewer' }), true)).toMatchObject({
      request: { role: 'Reviewer', name: 'Sam Reviewer', contractorId: null, companyName: null, accountManagerUserId: null },
    });
  });

  it('needs a name for team members, since that is how the team sees them', () => {
    expect(toInviteRequest(form({ role: 'Reviewer', name: '  ' }), true)).toEqual({
      error: "Enter their name: it's how the team will see them in the app.",
    });
    expect('request' in toInviteRequest(form({ name: '' }), false)).toBe(true);   // optional for contractors
  });
});

describe('join page', () => {
  const failure = (status: number, detail = 'API says why') =>
    redeemFailure(new HttpErrorResponse({ status, error: { detail } }));

  it('maps redeem failures to what the invitee can do next', () => {
    expect(failure(404)).toEqual({ kind: 'invalid', message: 'API says why' });
    expect(failure(403)).toEqual({ kind: 'wrong-account', message: 'API says why' });
    expect(failure(409)).toEqual({ kind: 'already', message: 'API says why' });
    expect(failure(502).kind).toBe('error');
    expect(redeemFailure(new HttpErrorResponse({ status: 0 })).kind).toBe('error');
  });

  it('only redeems for the account the invite was sent to', () => {
    expect(signedInState('Pat@Smith.com', ' pat@smith.com ')).toBe('redeem');
    expect(signedInState('pat@smith.com', 'admin@ourteam.com')).toEqual({
      kind: 'wrong-account',
      message: "You're signed in as admin@ourteam.com, but this invite is for pat@smith.com. Sign out to accept it with that email address.",
    });
    expect(signedInState('pat@smith.com', null)).toMatchObject({ kind: 'wrong-account' });
  });

  it('builds the return path with the token escaped', () => {
    expect(joinPath('abc_-123')).toBe('/join?invite=abc_-123');
    expect(joinPath('a b&c')).toBe('/join?invite=a%20b%26c');
  });
});
