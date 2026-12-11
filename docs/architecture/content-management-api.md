# Content Management APIs & Publishing Workflow (Batch 9)

## 1. Overview & Security Boundaries

All administrative CMS endpoints are mounted under `/api/v1/admin/*` and require:
- Valid HTTP-only administrator session cookie (`requireAuth`).
- Trusted `Origin` header (`ADMIN_ORIGIN`) and `X-CSRF-Token` (`requireSessionCsrf`) on all mutating requests (`POST`, `PATCH`, `DELETE`).
- Server-side permission enforcement (`requirePermission`) and `Cache-Control: no-store`.

All public read endpoints are mounted under `/api/v1/public/*`, require no authentication, return **published snapshots only** through explicit serializers, and set `Cache-Control: public, max-age=60, stale-while-revalidate=300`.

---

## 2. Administrative Endpoints

Standard CRUD + lifecycle routes (where supported by the resource):

```text
GET    /api/v1/admin/{resource}
POST   /api/v1/admin/{resource}
GET    /api/v1/admin/{resource}/:id
PATCH  /api/v1/admin/{resource}/:id
DELETE /api/v1/admin/{resource}/:id

POST   /api/v1/admin/{resource}/:id/publish
POST   /api/v1/admin/{resource}/:id/unpublish
POST   /api/v1/admin/{resource}/:id/archive
POST   /api/v1/admin/{resource}/:id/restore

GET    /api/v1/admin/{resource}/:id/revisions
GET    /api/v1/admin/{resource}/:id/revisions/:revisionId
POST   /api/v1/admin/{resource}/:id/rollback
```

### Supported Resources & Permissions

| Resource | Base Path | Read | Draft (`POST`/`PATCH`/Rollback) | Publish / Unpublish | Archive / Restore / Delete |
| --- | --- | --- | --- | --- | --- |
| Events | `/api/v1/admin/events` | `events:read` | `events:create`, `events:update` | `events:publish` | `events:archive`, `events:delete` |
| Galleries | `/api/v1/admin/galleries` | `galleries:read` | `galleries:create`, `galleries:update` | `galleries:publish` | `galleries:archive`, `galleries:delete` |
| Projects | `/api/v1/admin/projects` | `projects:read` | `projects:create`, `projects:update` | `projects:publish` | `projects:archive`, `projects:delete` |
| Technical Areas | `/api/v1/admin/technical-areas` | `technical-areas:read` | `technical-areas:create`, `technical-areas:update` | `technical-areas:publish` | `technical-areas:archive`, `technical-areas:delete` |
| Pages (`home`, `about`) | `/api/v1/admin/pages` | `pages:read` | `pages:create`, `pages:update` | `pages:publish` | — |
| Announcements | `/api/v1/admin/announcements` | `announcements:read` | `announcements:create`, `announcements:update` | `announcements:publish` | `announcements:archive`, `announcements:delete` |
| Achievements | `/api/v1/admin/achievements` | `achievements:read` | `achievements:create`, `achievements:update` | `achievements:publish` | `achievements:archive`, `achievements:delete` |
| Team Members | `/api/v1/admin/team-members` | `team:read` | `team:manage` | `team:manage` | `team:manage` |
| Team Appointments | `/api/v1/admin/team-appointments` | `team:read` | `team:manage` (`POST`/`PATCH`/`DELETE`) | — | — |
| Academic Sessions | `/api/v1/admin/academic-sessions` | `academic-sessions:read` | `academic-sessions:manage` (`POST`/`PATCH`/`activate`/`archive`) | — | — |
| Site Settings (Singleton) | `/api/v1/admin/settings` | `settings:read` | `settings:update` (`settings:manage` for identity/policies) | `settings:update` | `settings:manage` (rollback) |
| Media Metadata | `/api/v1/admin/media` | `media:read` (`GET /`, `/:id`, `/:id/references`) | `media:update` (`PATCH /:id`) | — | — |

### Role Capabilities
- `SUPER_ADMIN`: Full access including `settings:manage` (institutional identity, emails, logos, Privacy Charter, Code of Conduct, settings rollback).
- `ADMIN`: Full content lifecycle (create, edit, publish, archive, delete, team/session management, general settings).
- `EDITOR`: Create and edit drafts, roll back revisions into drafts; **cannot** publish, unpublish, archive, or delete.
- `VIEWER`: Read-only administrative access (`*:read`).

---

## 3. Draft, Publication, Revision & Rollback Workflow

1. **Draft Creation (`POST`)**: Creates a record with `publicationStatus: "draft"`. Invisible to all public endpoints.
2. **Draft Editing (`PATCH`)**: Updates draft fields without mutating any live `ContentRevision` snapshot. `publicationStatus` cannot be set directly via `PATCH`.
3. **Publishing (`POST /:id/publish`)**: Runs inside a MongoDB transaction (`adminTransaction`):
   - Validates draft completeness and references (e.g., galleries require `attributionStatus === "verified"` and verified media; achievements require `verificationStatus === "verified"`).
   - Creates an immutable `ContentRevision` with incrementing `version` (`1, 2, 3...`).
   - Sets `publicationStatus: "published"`, `publishedRevision`, `publishedAt`, and `publishedListing`.
   - Writes an `AuditLog` entry in the same transaction.
4. **Subsequent Edits**: `PATCH` modifies only the editable draft; public endpoints continue serving `publishedRevision.snapshot` until republished.
5. **Rollback (`POST /:id/rollback`)**: Restores the selected historical `ContentRevision.snapshot` into the **editable draft** after validating references. Historical revisions are never erased. An explicit `POST /:id/publish` is required before rolled-back changes become publicly visible.

---

## 4. Concurrency & Reference Integrity

- **Optimistic Concurrency**: All schemas use Mongoose `__v` (`optimisticConcurrency: true`). Callers may pass `version` in `PATCH`, `DELETE`, `publish`, `unpublish`, `archive`, `restore`, and `rollback` payloads; stale updates fail with `409 CONFLICT`.
- **Transactions**: Critical multi-document mutations (`publish`, `rollback`, `academic-sessions/:id/activate`, `archive`, `delete`, `settings`) execute inside `adminTransaction` with snapshot read concern, majority write concern, and up to 3 retries on transient transaction errors. Non-transactional fallbacks are disallowed (`503 TRANSACTIONS_REQUIRED`).
- **Reference Integrity**: Deleting or archiving an Event, Project, TeamMember, or AcademicSession referenced by active records returns `409 RESOURCE_IN_USE` with blocking counts. Removing an item from a Gallery never deletes the underlying `Media` record.

---

## 5. Public Read APIs & Pagination

```text
GET /api/v1/public/home
GET /api/v1/public/about
GET /api/v1/public/events
GET /api/v1/public/events/:slug
GET /api/v1/public/galleries
GET /api/v1/public/galleries/:slug
GET /api/v1/public/projects
GET /api/v1/public/projects/:slug
GET /api/v1/public/team
GET /api/v1/public/academic-sessions
GET /api/v1/public/technical-areas
GET /api/v1/public/technical-areas/:slug
GET /api/v1/public/announcements
GET /api/v1/public/achievements
GET /api/v1/public/settings
```

### Pagination Response Envelope

```json
{
  "success": true,
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 0
  }
}
```

### `/api/v1/public/home` Aggregation Payload (TanStack Query Target)

Returns `{ page, technicalAreas, featuredEvents, featuredProjects, featuredGallery, leadershipPreview, activeSession, activeAnnouncements, settings }` using bounded queries and batch-resolved verified `Media` DTOs.

- **Events**: `temporalState` (`upcoming` | `ongoing` | `elapsed` | `unconfirmed`) is derived at request time in `Asia/Kolkata`. Registration links are suppressed (`isOpen: false, externalUrl: null`) when elapsed, unconfirmed, outside `opensAt`/`closesAt`, or cancelled.
- **Announcements**: Filtered by `startsAt <= now < expiresAt`.
- **Projects**: Unverified `repository` / `demonstration` URLs are omitted (`null`).

---

## 6. Error Codes

| HTTP | Code | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` / `INVALID_ID` / `INVALID_MEDIA_REFERENCE` | Invalid payload, ObjectId, or missing reference |
| `401` | `AUTHENTICATION_REQUIRED` | Missing or expired admin session |
| `403` | `FORBIDDEN` / `INVALID_CSRF_TOKEN` | Missing permission or CSRF/origin failure |
| `404` | `NOT_FOUND` / `REVISION_NOT_FOUND` | Missing or unpublished resource |
| `409` | `CONFLICT` / `DUPLICATE_VALUE` / `RESOURCE_IN_USE` / `ARCHIVED_CONTENT` | Version conflict, duplicate slug, or blocking references |
| `422` | `UNVERIFIED_MEDIA` / `UNVERIFIED_ATTRIBUTION` / `UNVERIFIED_ACHIEVEMENT` / `EMPTY_GALLERY` | Publication gate failed |
| `503` | `TRANSACTIONS_REQUIRED` / `DATABASE_UNAVAILABLE` | Replica-set transactions unavailable |

---

## 7. Media Boundaries & Frontend Advisories

- **Media Management (Batch 10 Scope)**: Batch 9 exposes metadata inspection/editing (`GET /admin/media`, `PATCH /admin/media/:id`, `GET /admin/media/:id/references`) without binary uploads, Cloudinary integration, or physical asset deletion.
- **Frontend Dependency Advisories**: `npm audit` reports 5 advisories in the client workspace (`vite` high/dev, `source-map-js` high/dev-transitive, `postcss-selector-parser` moderate/dev-transitive, `react-router` high/prod-transitive, `react-router-dom` moderate/prod-direct). Left unchanged in Batch 9 to avoid unverified frontend regressions; scheduled for Batch 17 review.
