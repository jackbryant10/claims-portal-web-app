# Roofing Claims – web app

Angular 22 + Angular Material front end for [roofing-crm-api](../roofing-crm-api). Contractors upload claims (Eagle report, insurance estimate, photos). The review team records the missed or underpriced items and sends those findings back. The layout and styling follow the UI mock (`roofing-claims-web.html`).

Requires Node 20.19+ / 22.12+ / 24+ (developed on Node 26).

## Run locally

1. Start the API and its local services (see the API README): `docker compose up -d`, then run the API's `http` profile on <http://localhost:5111>.
2. In this folder:

   ```bash
   npm install
   npm start          # ng serve → http://localhost:4200
   ```

The API already allows `http://localhost:4200` through CORS, for both the API and Azurite.

### Signing in during development

`src/environments/environment.development.ts` uses `auth.mode: 'dev'`. There is no login. The **Contractor / Team** switch in the top bar sends the API's `X-Dev-User` header (`contractor` or `reviewer`, from `DevAuth:Users` in the API's `appsettings.Development.json`). The choice is remembered in localStorage.

To test real Auth0 sign-in locally, set `mode: 'auth0'` and fill in `domain`, `clientId` (the SPA application) and `audience` (the API identifier). Add `http://localhost:4200` to the Auth0 app's callback, logout and web-origin URLs. The access token is attached only to `${apiBaseUrl}/api/*`, never to blob storage URLs.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server with the development environment |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build into `dist/` (uses `environment.ts`, fill it in at deploy time) |

## How it fits together

```
src/app/
  core/        api client, session (/api/me + route guards), sidebar list store,
               upload flow, dev sign-in header, toast, problem-details messages
  layout/      shell: the mock's sidebar + main panel grid
  contractor/  claim-form (new claim and drafts), claim-status (timeline, reply to
               info requests, findings), contractor-claim-page (/claims/:id)
  team/        team-claim-page (/review/:id savings review), team-home (/review)
  shared/      status badge, USD pipe, icons, confirm and message dialogs
src/styles.scss  the mock's design tokens (light + dark) and classes, plus the
                 Material theme mapped onto those tokens
```

**Uploads** use the API's three-step flow: register the file, `PUT` the bytes straight to blob storage with the SAS URL, then confirm. Up to three files upload at once. Submitting a new claim creates a draft first. If an upload fails, the draft and the files already uploaded are kept, and pressing **Submit claim** again uploads only what's missing.

**Routes:** `/claims/new` and `/claims/:id` are contractor-only. `/review` and `/review/:id` are team-only (Reviewer or Admin). `/` sends each role to its home page.

## Not built yet

- The mock's **AI estimate analysis** card (deferred to a later phase; the Finding table already has the columns for it).
- **Reviewer assignment.** The API has `POST /api/claims/{id}/assign` and `GET /api/team-users`, but the mock has no UI for it.
- Admin screens for contractors and invites.
- The mock's "View notification email" preview, which was only a demo of the email the API sends.
