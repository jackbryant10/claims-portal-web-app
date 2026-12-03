import { Environment } from './environment.model';

// Used by `ng serve`. Local API from roofing-crm-api (http profile).
export const environment: Environment = {
  production: false,
  apiBaseUrl: 'http://localhost:5111',
  auth: {
    // Switch to 'auth0' and fill in the values below to test real sign-in locally.
    mode: 'auth0',
    auth0: {
    domain: 'dev-d4pmqjvxxlls8p7w.us.auth0.com',
    clientId: '82R7oeoKVN7WSVKlygBx3dSg3bG7Of0I',
    audience: 'https://api.roofing-claims.dev',
  },
  },
  devUsers: [
    { key: 'contractor', label: 'Contractor' },
    { key: 'reviewer', label: 'Team' },
  ],
};
