# Administrator authentication and authorization

Administrator accounts are separate from public Team Member profiles. Run `npm run admin:create` after preparing a development database that supports transactions. An operator chooses the initial password in an interactive terminal that hides it and requires confirmation. The bootstrap marker has a partial unique index. The account, ownership record and audit entry commit together.

Existing administrators with `admins:manage` can create accounts with a cryptographically generated temporary password. The API returns it once in a no-store response. Deliver it through an approved secure channel. The new administrator can sign in to change the password, see their identity, or sign out. Protected work requires a permanent password. Passwords use Argon2id with 19 MiB of memory, two passes and parallelism of one. They accept 15–128 characters, and sign-in errors use the same response for wrong credentials, unknown users and inactive accounts. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

## Sessions and browser integration

- The API generates a new 256-bit opaque session token on login. MongoDB stores its SHA-256 digest. A replacement login revokes the token supplied with that browser request.
- Every authenticated request checks the session’s revocation flag, its 30-minute rolling idle expiration and 12-hour absolute expiration, and the current account status and credential version. An indexed TTL removes expired sessions eventually.
- Password changes, suspension, account deactivation and all-session revocation invalidate the credential version and existing sessions. Individual revocation verifies session ownership. Role changes take effect on subsequent requests made with an existing session.
- The session cookie is host-only, HttpOnly, SameSite Strict and restricted to `/api/v1`. Production adds Secure and a `__Secure-` prefix. The cookie has an explicit absolute expiry. Production requires HTTPS and the admin application and API should use the same registrable site. Use the same hostname for both services during development, even if their ports differ.
- Set the exact administrator origin or allowlist in `ADMIN_ORIGIN`, separate from the public `CLIENT_ORIGIN`. The admin application uses credentialed fetch. For login, fetch `GET /api/v1/auth/csrf` first. Send its token in the `X-CSRF-Token` header. The API checks a short-lived signed browser cookie and the trusted Origin on login.
- The login and identity responses return a CSRF token bound to the current session. Keep it in memory and send it in `X-CSRF-Token` with every subsequent write, including logout. Every write checks the explicit administrator Origin. Credential-bearing requests require JSON and a 16 KB body limit. Cookie or CSRF credentials stay out of local storage.
- Set `AUTH_CSRF_SECRET` to a unique random base64url secret. All instances serving the same administrative origin need the same secret. Rotating it invalidates existing CSRF tokens. Reloading identity issues a token under the new secret.

## API endpoints

| Method and path under `/api/v1` | Access and result |
| --- | --- |
| `GET /auth/csrf` | Issues a 10-minute browser-bound login challenge. |
| `POST /auth/login` | Validates login CSRF, credentials and account status. Returns identity, permissions and a session-bound CSRF token. |
| `GET /auth/me` | Returns current identity, effective permissions and session CSRF. |
| `POST /auth/logout`, `POST /auth/logout-all` | Revokes the current session or all sessions; clears the browser cookie. |
| `POST /auth/change-password` | Verifies the current password and revokes all sessions. Requires a new login. |
| `GET /auth/sessions` | Lists up to 50 current sessions for the authenticated account. |
| `DELETE /auth/sessions/:sessionId` | Revokes one session belonging to the authenticated account. |
| `GET /admin/users`, `GET /admin/users/:id` | `admins:read`. The list supports an ID cursor and capped limit. |
| `POST /admin/users` | `admins:manage`. Creates an administrator and returns their temporary password once. |
| `PATCH /admin/users/:id/role`, `PATCH /admin/users/:id/status` | `admins:manage`. Changes eligible accounts. Decisions use current authorization and protect the institutional owner. |
| `POST /admin/users/:id/revoke-sessions` | `admins:manage`. Revokes all sessions for the target and invalidates their credential version. |
| `POST /admin/ownership/transfer` | Current institutional owner with `ownership:transfer` and current-password confirmation. Transfers ownership to an active Super Admin who has changed any temporary password. |

## Roles and ownership

| Role | Permissions |
| --- | --- |
| `VIEWER` | Read-only access across planned content modules. |
| `EDITOR` | Viewer access, content creation, draft edits, review submission and media preparation. |
| `ADMIN` | Editor access, publishing and archiving, media management, team and academic-session management, limited settings updates and audit reads. |
| `SUPER_ADMIN` | Admin access, account and role management, full site settings and eligibility for the protected ownership operation. |

Permissions are loaded from the server-side role registry. Middleware rejects missing authentication, unknown permissions and temporary-password accounts. The future settings service must enforce the field-level boundary between `settings:update` and `settings:manage`. A Super Admin’s account role and institutional ownership are separate. An owner must be an active Super Admin and cannot be demoted, suspended or deactivated until ownership is transferred. Administrators cannot change their own role or account status. Deactivated accounts remain available for historical audit references.

Account and ownership mutations serialize through a single governance record. Ownership transfer, privilege changes, account state updates and their audits use MongoDB transactions. Password changes and account-wide session invalidation also write atomically. Unsupported standalone operations return `503 TRANSACTIONS_REQUIRED`. [MongoDB transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/)

## Collections and audit

| Collection | Indexes and purpose |
| --- | --- |
| `administrators` | Unique normalized email, unique partial bootstrap marker and status/role lookup. |
| `administrator_sessions` | Unique token hash, idle-expiry TTL and per-account session ordering. |
| `administrator_governance` | Fixed primary key for the serialized institutional ownership pointer. |
| `audit_logs` | Actor/time and target/time lookup. A TTL expires routine login, logout and self-service session events after 90 days. Account, password and ownership events have no automatic expiry. |

Audit entries are appended through the application service with an actor, action, target, request ID, outcome, timestamp and allowlisted summary. They exclude passwords, hashes, session/CSRF tokens, credential headers, database URLs and bodies. Logout and individual revocation take effect immediately even if a subsequent audit write fails. Critical changes and their audit are committed in the same database transaction. Batch 7 content and revision ownership fields reference the administrator model. Public API serializers explicitly choose which account and session fields to expose.

## Deployment and deferred checks

Deploy behind HTTPS. Configure and validate proxy trust and rate-limit behavior before public exposure. The current rate limit stores counters in the API process. For multiple instances, use an appropriate perimeter limit or shared implementation in a later batch. MFA, recovery, public registration and admin UI are outside this implementation. Use a replica set in development to exercise transactional endpoints without touching the production database.

The consolidated tests should cover browser cookie handling across production origins, privileged concurrency and failed-transaction rollback, rate limiter behavior under proxies, expiry/TTL boundaries, and session-version races. Content permission checks must be repeated in every Batch 9 write service.
