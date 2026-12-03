import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { authHttpInterceptorFn, provideAuth0 } from '@auth0/auth0-angular';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { devUserInterceptor } from './core/dev-auth';

const useAuth0 = environment.auth.mode === 'auth0';
const { domain, clientId, audience } = environment.auth.auth0;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([useAuth0 ? authHttpInterceptorFn : devUserInterceptor])),
    ...(useAuth0
      ? [
          provideAuth0({
            domain,
            clientId,
            authorizationParams: { audience, redirect_uri: window.location.origin },
            // Only API calls get the token; blob storage SAS URLs must not. The first match wins:
            // the invite lookup on /join runs before sign-up, so it goes without a token then.
            httpInterceptor: {
              allowedList: [
                { uri: `${environment.apiBaseUrl}/api/invites/lookup`, allowAnonymous: true },
                `${environment.apiBaseUrl}/api/*`,
              ],
            },
            cacheLocation: 'localstorage',
            useRefreshTokens: true,
          }),
        ]
      : []),
    { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline', subscriptSizing: 'dynamic' } },
  ],
};
