# JiffyCRM UI

Next.js frontend for JiffyCRM. The UI owns the OAuth/OIDC flow and calls the `identity-link` gRPC service server-side to resolve every login to an internal `user_id`.

## Architecture

```text
Browser
  -> Next.js Auth.js route / session cookie (contains only the internal user ID)
  -> server-side gRPC client
  -> identity-link GetOrCreate
  -> identity_link PostgreSQL
```

Rules:

- The browser never calls identity-link.
- Only server code imports `lib/identity-link.ts`.
- The session contains only the internal user ID; email, name, provider subject, and tokens are not exposed.
- The UI has no user database. identity-link remains the identity authority.

## Requirements

- Node.js 20.9+
- npm
- A running identity-link gRPC service on `localhost:50051` (or `identity-link:50051` in Docker)
- OAuth credentials for at least one provider

## Setup

Secrets are managed in Infisical. The repository is linked to the `jiffycrm` project through `.infisical.yaml`.

```bash
npm install
infisical login
infisical init     # first time only; select jiffycrm
make dev           # Infisical dev secrets + npm run dev
```

`make dev` is equivalent to `infisical secrets-manager run --env=dev -- npm run dev`. Do not start the dev server with a plain `npm run dev`: no `AUTH_*` variables are injected then, so Google/Microsoft sign-in fails with "not configured" errors. The dev server warns about this at startup when the auth environment is incomplete.

Open http://localhost:3000/login.

`.env.local` is not required when using Infisical. Never commit real secrets; `.env.local` remains ignored if you need a temporary local override.

## Environment

| Variable | Required | Notes |
| --- | --- | --- |
| `AUTH_SECRET` | yes | At least 32 random bytes; generate with `openssl rand -base64 48` |
| `AUTH_URL` | yes | `http://localhost:3000` locally; public HTTPS origin in production |
| `AUTH_TRUST_HOST` | Docker/proxies | Set to `true` only when the host is controlled by the deployment |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | optional pair | Enables Google sign-in |
| `AUTH_MICROSOFT_ENTRA_ID_ID` / `AUTH_MICROSOFT_ENTRA_ID_SECRET` | optional pair | Enables Microsoft Entra ID sign-in |
| `AUTH_MICROSOFT_ENTRA_ID_ISSUER` | B2B | Default: `https://login.microsoftonline.com/organizations/v2.0` |
| `IDENTITY_LINK_ADDR` | yes | `localhost:50051` locally, `identity-link:50051` in Compose |
| `MEMBERSHIP_ADDR` | yes | `localhost:50052` locally, `membership:50052` in Compose |
| `USER_SERVICE_ADDR` | yes | `localhost:50053` locally, `user:50053` in Compose |
| `ENTITY_ADDR` | yes | `localhost:50054` locally, `entity:50054` in Compose |
| `RECORD_ADDR` | no | `localhost:50055` locally, `record:50055` in Compose |
| `AGENT_ADDR` | yes | `localhost:50057` locally, `agent:50057` in Compose |
| `ALLOWED_MICROSOFT_TENANT_IDS` | optional | Comma-separated Entra tenant GUID allowlist; strongly recommended in production |

Never commit `.env.local`. It is ignored by git. The canonical dev values live in Infisical.

## Provider setup

### Google

1. Create an OAuth 2.0 Web application client in Google Cloud.
2. Add redirect URI `http://localhost:3000/api/auth/callback/google`.
3. Add the production redirect URI when deploying.
4. Set `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

Google sign-in requires a verified email (`email_verified === true`).

### Microsoft Entra ID (B2B)

1. Register an application in Microsoft Entra admin center.
2. Supported account types: multi-tenant organizational accounts.
3. Add redirect URI `http://localhost:3000/api/auth/callback/microsoft-entra-id`.
4. Create a client secret and set `AUTH_MICROSOFT_ENTRA_ID_ID` / `AUTH_MICROSOFT_ENTRA_ID_SECRET`.
5. Keep `AUTH_MICROSOFT_ENTRA_ID_ISSUER=https://login.microsoftonline.com/organizations/v2.0` for B2B.
6. In Token configuration, add the optional ID-token claim `email` for managed users. Without an email claim, sign-in is rejected because identity-link requires an email.
7. Optionally set `ALLOWED_MICROSOFT_TENANT_IDS` to restrict which organizations can sign in.

The provider subject sent to identity-link is `${tid}:${oid}` so users from different tenants cannot collide. Microsoft Entra's email claim is tenant-mutable; account linking by email is a documented trust assumption. Use a tenant allowlist and review the security notes in identity-link.

## Scripts

| Command | Purpose |
| --- | --- |
| `make dev` | Development server with Infisical dev secrets (preferred) |
| `npm run dev` | Development server without Infisical injection — OAuth providers will not be configured |
| `npm run build` | Production build |
| `npm run start` | Production server |
| `npm run lint` | ESLint |
| `npm test` | Provider identity mapping tests |
| `./scripts/sync-identity-proto.sh` | Refresh the vendored identity-link proto |
| `./scripts/sync-record-proto.sh` | Refresh the vendored record-service protos |

## Session behavior

- Auth.js JWT strategy; no adapter and no UI database.
- 7-day session, refreshed at most once per day.
- `signIn` calls identity-link with the provider identity and email.
- The internal user ID is stored in the JWT and returned as `session.user.id`.
- Name, email, picture, and provider claims are stripped from the token/session.
- A failed identity-link call fails the login closed with a generic error.

## Testing and validation

```bash
npm run lint
npm run build
npm test
```

Manual checks:

1. Start identity-link and confirm gRPC health.
2. Sign in with Google; verify `/organizations` loads.
3. Verify `GetByProvider` in identity-link returns the same user.
4. Sign in with Microsoft Entra ID; verify the composite `tid:oid` subject.
5. Confirm `/api/auth/session` contains only the internal user ID.
6. Stop identity-link and confirm login fails without creating a session.

## Docker

The runtime image includes the vendored `proto/` directory, so the gRPC client works after build.

```bash
docker build -t jiffycrm/ui .
docker run --rm -p 3000:3000 --env-file .env.local jiffycrm/ui
```

In the overview Compose stack, set `IDENTITY_LINK_ADDR=identity-link:50051`. See the `overview` repository for the full stack.
