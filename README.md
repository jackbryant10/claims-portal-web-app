# Roofing Claims – web app

Angular 22 + Angular Material front end for [roofing-crm-api](../roofing-crm-api). Contractors upload claims: the insurance estimate and photos are required, while an Eagle report and links to documents stored online (Google Drive, Dropbox, EagleView) are optional. The review team records the missed or underpriced items and sends those findings back. The layout and styling follow the UI mock (`roofing-claims-web.html`).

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

To test real Auth0 sign-in locally, set `mode: 'auth0'` and fill in `domain`, `clientId` (the SPA application) and `audience` (the API identifier). In the Auth0 SPA application, add these URLs:

| Setting | URLs |
| --- | --- |
| Allowed Callback URLs | `http://localhost:4200` |
| Allowed Web Origins | `http://localhost:4200` |
| Allowed Logout URLs | `http://localhost:4200` and `http://localhost:4200/join` |

The `/join` logout URL is for "sign out and use the invite". The access token is attached only to `${apiBaseUrl}/api/*`, never to blob storage URLs. The one exception is `POST /api/invites/lookup`, which is sent without a token when nobody is signed in.

The dev header sign-in can't try the sign-up flow. `/join` still shows the invite, but sign-up only happens through Auth0.

### Signing up (invites)

Contractors join through an invite from their team member. See the API README for the server side. In the web app:

1. **The team member sends an invite.** On the **My contractors** page (**Contractors & team** for admins), **Invite contractor** asks for an email, an optional name and a company:
   - an existing company, or
   - a new company, which is assigned to the reviewer who sends the invite. Admins choose who manages it.

   Admins can also invite reviewers and admins. Afterwards the dialog shows the sign-up link with a **Copy link** button, in case the email didn't go out. The page also lists open invites, with **Resend** (new link) and **Revoke**.
2. **The invitee opens `/join?invite=…`.** This page is public. It shows who invited them and to which company. **Create account** opens Auth0's sign-up screen with their email filled in; **I already have an account** opens the sign-in screen.
3. **Back from Auth0, `/join` claims the invite.** The API saves their role and company. The page fetches a fresh token and opens the app; if the fresh token still has no role, it does a full sign-in round trip, which skips the password because the Auth0 session is live.
   - **Wrong email:** the page explains and offers **Sign out and use the invite**.
   - **Account already set up:** it links into the app.
   - **Invite used, expired or revoked:** it says so.

Someone signed in to Auth0 whom the API doesn't recognise always gets a **Sign out** button, in the header and on the "We couldn't sign you in" card.

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Dev server with the development environment |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Production build into `dist/` (uses `environment.ts`, fill it in at deploy time) |

## How it fits together

```
src/app/
  core/        api client, session (/api/me + route guards), sign-in (Auth0 helpers safe
               in dev mode), sidebar list store, upload flow, dev sign-in header, toast,
               problem-details messages
  layout/      shell: the mock's sidebar + main panel grid
  contractor/  claim-form (new claim and drafts), claim-status (timeline, reply to
               info requests, findings), contractor-claim-page (/claims/:id)
  team/        team-claim-page (/review/:id savings review), team-home (/review),
               contractors-page (/contractors: companies, invites, admin reassignment)
  invites/     join-page (/join, public), invite-dialog, invite-form rules
  shared/      status badge, USD pipe, icons, confirm and message dialogs
src/styles.scss  the mock's design tokens (light + dark) and classes, plus the
                 Material theme mapped onto those tokens
```

**Uploads** use the API's three-step flow: register the file, `PUT` the bytes straight to blob storage with the SAS URL, then confirm. Up to three files upload at once. Submitting a new claim creates a draft first. If an upload fails, the draft and the files already uploaded are kept, and pressing **Submit claim** again uploads only what's missing.

**Links** (`shared/claim-links.ts`) let a contractor attach documents that live online instead of uploading them.
- **On the claim form:** links are kept on the page until **Submit claim** and saved with the uploads.
- **When the team asks for more information:** links are saved as soon as they're added.

`core/links.ts` accepts only http/https addresses and adds `https://` if it's missing. Links open in a new tab. The team sees them in the claim's Files card.

**Routes:**

| Route | Who can open it |
| --- | --- |
| `/claims/new`, `/claims/:id` | Contractors only |
| `/review`, `/review/:id`, `/contractors` | The team (Reviewer or Admin) |
| `/join` | Anyone, signed in or not |
| `/` | Sends each role to its home page |

Reviewers see only the companies they manage, and their claims. The API enforces this, not the web app.

## Not built yet

- The mock's **AI estimate analysis** card (deferred to a later phase; the Finding table already has the columns for it).
- **Per-claim reviewer assignment.** The API has `POST /api/claims/{id}/assign`, but each company now has one account manager, so this is rarely needed.
- Editing a company's details (name, contact, active). The API has `PUT /api/contractors/{id}`, but there's no UI yet.
- The mock's "View notification email" preview, which was only a demo of the email the API sends.
