export type AuthMode = 'dev' | 'auth0';

export interface DevUserOption {
  /** A key under DevAuth:Users in the API's appsettings.Development.json. */
  key: string;
  label: string;
}

export interface Environment {
  production: boolean;
  /** API origin, no trailing slash. */
  apiBaseUrl: string;
  auth: {
    /**
     * 'dev': no sign-in; requests carry the API's X-Dev-User header (Development only).
     * 'auth0': Auth0 Universal Login; requests carry the access token.
     */
    mode: AuthMode;
    auth0: { domain: string; clientId: string; audience: string };
  };
  /** The sides offered by the dev sign-in switch (dev mode only). */
  devUsers: DevUserOption[];
}
