import { Environment } from './environment.model';

// Used by `ng serve`. Local API from roofing-crm-api (http profile).
export const environment: Environment = {
  production: false,
  apiBaseUrl: 'http://localhost:5111',
  auth: {
    // Switch to 'auth0' and fill in the values below to test real sign-in locally.
    mode: 'dev',
    auth0: { domain: '', clientId: '', audience: '' },
  },
  devUsers: [
    { key: 'contractor', label: 'Contractor' },
    { key: 'reviewer', label: 'Team' },
  ],
};
