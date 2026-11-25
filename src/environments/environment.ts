import { Environment } from './environment.model';

// Production build. Fill these in at deploy time.
export const environment: Environment = {
  production: true,
  apiBaseUrl: '',
  auth: {
    mode: 'auth0',
    auth0: { domain: '', clientId: '', audience: '' },
  },
  devUsers: [],
};
