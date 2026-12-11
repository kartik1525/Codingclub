# Admin CMS Content Management Architecture (Batch 14)

## 1. Overview

The `admin/` workspace implements a full institutional Content Management System (CMS) for the BBS Coding Club website. Every editorial module supports both:

- **Development Mock Mode** (`VITE_ADMIN_DATA_SOURCE=mock` in `admin/.env`): Stateful in-memory CMS store (`admin/src/mocks/mock-cms.js`) supporting CRUD, draft/publish/unpublish/archive/restore, revision history, rollback, optimistic concurrency (`409 CONFLICT`), RBAC checks (`403 FORBIDDEN`), and `RESOURCE_IN_USE` reference blocking—without requiring MongoDB Atlas or Cloudinary credentials.
- **API Mode** (`VITE_ADMIN_DATA_SOURCE=api`): Connects to the Express backend (`/api/v1/admin/*`) using opaque HTTP-only cookie sessions and CSRF protection.

Production builds gate mock imports behind `import.meta.env.DEV && isMockMode` so `mock-cms.js` and `mock-auth.js` are tree-shaken out of `admin/dist/`.

## 2. Shared Editorial Infrastructure

- **`cmsApi` (`admin/src/api/cms-api.js`) & `useCmsResource` (`admin/src/hooks/useCmsResource.js`)**: Standardized TanStack Query keys (`cmsKeys`), list/detail/revision queries, and cache-invalidating mutations.
- **`ContentEditorShell` (`admin/src/features/content/ContentEditorShell.jsx`)**: Sticky publication sidebar showing version (`__v`), `publicationStatus`, unsaved-edit notices, and permission-gated Save Draft / Discard / Publish / Unpublish / Archive / Restore / Delete actions.
- **`RevisionHistory` (`admin/src/features/content/RevisionHistory.jsx`)**: Displays immutable revision snapshots, field-level diffs against the current draft, and confirmed rollback into an editable draft (never silently overwriting published content).
- **`VersionConflictDialog` (`admin/src/features/content/VersionConflictDialog.jsx`)**: Handles HTTP `409 CONFLICT` responses without discarding local edits, allowing reload of the latest server record.
- **`MediaPicker` (`admin/src/features/media/MediaPicker.jsx`)**: Reusable single- and multi-select modal for choosing verified media records by MongoDB ID, with publication-eligibility warnings for unverified/rejected assets.

## 3. Recoverable Two-Phase Publication Workflow

To prevent published snapshots from becoming active before Cloudinary media assets are publicly accessible—without holding MongoDB transactions open during external network calls—`publishContent` (`server/src/services/content-lifecycle.js`) and `PublicationOperation` (`server/src/models/publication-operation.js`) execute:

1. Create a durable `PublicationOperation` record (`status: 'preparing'`).
2. Run `prepareExternalMedia` (`prepareExternalPublicMedia` in `server/src/services/reference-integrity.js`) **outside** the MongoDB transaction to promote any `authenticated` Cloudinary assets referenced by verified media to `public`.
3. Inside `adminTransaction`: re-fetch the target document, verify optimistic `__v` / version consistency, atomically activate the new `publishedSnapshot`, increment `publishedRevision`, create an immutable `ContentRevision`, and write an `AuditLog` entry.
4. Mark `PublicationOperation` as `committed` (or `failed` with `errorCode` if promotion or commit fails, leaving any previously active published snapshot intact).

**Cross-system limitation**: Because Cloudinary does not participate in MongoDB ACID transactions, an external promotion that succeeds right before a database write failure leaves the verified asset `public` on Cloudinary while the snapshot remains unpublished in MongoDB. Retrying publication is idempotent.

## 4. Event Websites & Registration Modes (Batch 14 Amendment)

`Event` (`server/src/models/event.js`), `server/src/routes/admin/events.js`, `serializePublicEvent` (`server/src/services/public-serializers.js`), and `client/src/data/adapters/normalize.js` support:

- `eventWebsiteUrl`: Optional standalone microsite URL rendered on event cards/previews as **"Visit Event Website"** (`target="_blank" rel="noopener noreferrer"`).
- `registration.mode`: `'internal' | 'external' | 'none'` (default `'none'`, backward-compatible inference to `'external'` when `enabled && externalUrl`).
- `registration.maxAttendees`: Optional integer capacity (`1..100000`).
- **Public rendering rules**:
  - `external`: Active registration CTA appears only while open and not expired; if `registrationHref === eventWebsiteUrl`, redundant duplicate buttons are suppressed.
  - `internal`: External URLs are suppressed in public payloads and an in-app registration unavailability notice is displayed until Batch 15 registration intake is implemented.
  - `none`: No registration button is shown.

## 5. Administration, Settings & Audit Logs

- **Site Settings (`admin/src/features/settings/SiteSettingsPage.jsx`)**: General fields require `settings:update` (`ADMIN+`); sensitive institutional fields (`clubName`, `institutionalAffiliation`, `officialEmail`, `institutionWebsite`, logos, `privacyCharter`, `codeOfConduct`) and publishing require `settings:manage` (`SUPER_ADMIN`).
- **Administrators (`admin/src/features/administrators/AdministratorsPage.jsx`)**: Provisioning displays the server-returned one-time `temporaryPassword`; supports role updates, account suspension/activation, session revocation, and password-confirmed `SUPER_ADMIN` ownership transfer.
- **Audit Logs (`server/src/routes/admin/audit.js` -> `GET /api/v1/admin/audit-logs`)**: Read-only paginated audit trail (`audit:read`) filterable by `actor`, `action`, `targetType`, `outcome`, and date range.
- **Membership Applications (`/applications`)**: Remains an explicit Batch 15 unavailable placeholder in `admin/src/features/placeholders/moduleDefinitions.js`.
