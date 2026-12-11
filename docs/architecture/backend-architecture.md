# Backend architecture

Batch 7 adds an independently runnable Node.js, Express and Mongoose API. The React application, Vite build, static SEO generation and public routes continue to use the existing source data. This guide covers the content models and database probes. The [authentication guide](authentication-and-authorization.md) covers the Batch 8 administrator API.

## Repository structure

```text
server/
  src/
    app.js                       Express configuration
    server.js                    Startup, listener and shutdown
    config/                      Environment, MongoDB and Pino
    models/                      Mongoose schemas and shared definitions
    middleware/                  Request identifiers, logging and errors
    routes/probes.js             Versioned health and readiness endpoints
    services/event-schedule.js   Event time interpretation
    validators/                  Field validators and bounded arrays
    utils/api-response.js        Response envelopes
  scripts/prepare-database.js    Collection and index provisioning
  .env.example
  package.json and package-lock.json
```

See the [server README](../../server/README.md) for setup. The API validates environment input before starting, establishes one MongoDB pool and checks connectivity before opening the HTTP listener. Readiness performs a short database ping. The process closes the listener and connection pool on shutdown. Logs contain request IDs, methods, status and duration. They omit request bodies, query strings and connection URLs.

## Collections

| Collection | Schema and relationships |
| --- | --- |
| `events` | Stable slug and legacy identifiers, descriptions, category, topics, venue, organizer, cover/poster, registration window and external URL. The schedule stores a timezone, verification, local calendar dates and optional exact instants. The outcome is recorded separately. |
| `media` | One record per provider and storage key. Stores file metadata, dimensions, alt text, attribution, ownership and verification. Photo bytes belong in storage outside MongoDB. |
| `galleries` | Optional event and cover references. Keeps media order in a bounded array of references with per-use caption and alt overrides. |
| `projects` | Stores category, year, contributors, stack, media and development status. Repository and demo records are optional and independently verified. Contributors may reference a team member or use an existing credit label. |
| `academic_sessions` | Stable session slug and a date range. A partial unique index allows at most one current session. |
| `team_members` | Person identity, optional portrait and initials, biography, interests, visibility and individual links. Private contact links are excluded from default query selection. |
| `team_appointments` | Joins a member to a session and dated role, with team group, academic programme, duties, order and featured flag. A person can hold different roles in different sessions. |
| `technical_areas` | Stable slugs, icon identifiers, overviews, topics, tools, learning activities and contribution opportunities. |
| `page_contents` | One draft root per page identifier, initially `home` and `about`. Sections have stable keys, explicitly allowed types, typed text and list items, media, CTAs, visibility and order. |
| `announcements` | Stable slug, priority, category, CTA and visibility window. Future public reads apply start and expiration rules at request time. |
| `achievements` | Verification and publication state, date, participant credits, optional event and project references, and media. |
| `site_settings` | Fixed `site-settings` document ID. Contains affiliation, contacts, logos, default SEO, membership availability, footer and policies. A MongoDB collection validator constrains the ID and the native unique `_id` index enforces the singleton. |
| `content_revisions` | Append-only publication snapshots keyed by content type, content ID and version. The snapshot stores only the validated public representation and has a 256 KiB limit. |

```mermaid
erDiagram
    ACADEMIC_SESSION ||--o{ TEAM_APPOINTMENT : contains
    TEAM_MEMBER ||--o{ TEAM_APPOINTMENT : holds
    EVENT o|--o{ GALLERY : groups
    GALLERY }o--o{ MEDIA : displays
    EVENT }o--o{ MEDIA : illustrates
    PROJECT }o--o{ MEDIA : illustrates
    MEDIA o|--o{ TEAM_MEMBER : portraits
    PAGE_CONTENT }o--o{ MEDIA : displays
    SITE_SETTINGS }o--o{ MEDIA : uses
    ACHIEVEMENT }o--o{ MEDIA : displays
    EVENT o|--o{ ACHIEVEMENT : recognizes
    PROJECT o|--o{ ACHIEVEMENT : recognizes
    CONTENT_ROOT ||--o{ CONTENT_REVISION : publishes
```

`CONTENT_ROOT` represents the revision-enabled collections in the table. Project contributors and achievement participants can also refer to team members.

## Integrity and indexes

- Slugs are trimmed, lowercased and unique for their collection. Dots are allowed for established identifiers such as `yukti-1.0`. Soft deletion leaves the slug reserved and stores deletion metadata. Applicable actor fields now reference the administrator model and remain nullable for legacy records.
- Event schedules default to `Asia/Kolkata`. Calendar dates can stand on their own. Exact instants must agree with those dates in the event timezone. A confirmed date without times is active on its campus day. An exact start without any end information only tells us when the scheduled start passes. Temporal state never changes the recorded outcome.
- Small lists are embedded and bounded. Galleries reference shared Media records. A cover or portrait is optional. Media keys are unique per provider, and a category/verification index supports editorial review. The gallery index supports association with an event and stable ordering.
- Public listing indexes use publication state, deletion metadata, fields from the published revision and an ID tie-breaker. Event dates and featured items, project categories, gallery events, technical-area order, achievement order and announcement windows have targeted indexes. Team appointments have session/active/group/order and member-history indexes. Member, session and role key prevent accidental duplicate appointments.
- Mongoose references do not enforce existence. Future write services must check target type, permitted state, attribution, link verification, same-root revision pointers, legacy alias collisions and appointment dates against the assigned session. Use full document validation for cross-field edits. Reviewed media and consented contact projections require explicit publish-time checks. Keep data about unverified contacts out of public projections.
- `db:prepare` provisions indexes explicitly. It checks an existing settings collection for the expected singleton validator and fails if the validator is missing. Resolve that mismatch with the database owner before serving content. Use a replica set or Atlas when the future publish and session-switch services need transactions. [MongoDB indexing](https://www.mongodb.com/docs/manual/core/index-unique/) · [MongoDB collection validation](https://www.mongodb.com/docs/manual/core/schema-validation/specify-json-schema/json-schema-tips/)

## Publication and revision strategy

The root document holds the editable fields. A published root points to an immutable `ContentRevision` and keeps a small indexed listing projection from that same version. Public readers will filter published, non-deleted roots and render the referenced snapshot. Editing draft fields leaves both the pointer and public listing intact. Media records and academic appointments follow their own verification and lifecycle rules.

The future publish service should validate the draft and all referenced records, construct an allowlisted snapshot, then use a transaction and an optimistic-concurrency check to insert the next version and move the pointer, timestamp and projection together. Rollback can repoint to a prior compatible revision and rebuild the projection after rechecking referenced content. Archiving and soft deletion remove the public root from reads while preserving history. If published attribution or consent is revoked, the service must withdraw the affected content or publish a corrected snapshot. The revision payload is internal and versioned. Admin page editing uses the typed Page Content schema.

## API conventions

| Endpoint | Success | Unavailable |
| --- | --- | --- |
| `GET /api/v1/health` | `200` with `data.status: "ok"` while the process is serving HTTP | A stopped or unstarted process has no listener. |
| `GET /api/v1/ready` | `200` with `data.status: "ready"` after a successful MongoDB ping | `503 DATABASE_UNAVAILABLE` while the connection cannot serve requests. |

Successful responses use `{ success: true, data }`. Errors use `{ success: false, error: { code, message } }`. A server-generated `X-Request-Id` correlates the response with logs. JSON payloads are capped at 100 KB. Requests use Helmet headers, no-store caching, exact-origin CORS and a process-local rate limit. CORS governs browser access. Future protected routes require their own authorization. Proxy trust and a production rate-limit strategy should be configured when deployment topology is known.

Future collection endpoints should use `limit` (default 20, maximum 100) and an opaque `cursor` tied to filters and a stable sort including the document ID. The success envelope can return `data: { items, pagination: { nextCursor } }` with a null cursor at the end.

## Static content mapping

The approved rendered content is the starting point. Some data files contain older or unused copy. Compare each entry with the active page or component before importing it.

| Source | Target and migration decision |
| --- | --- |
| `src/data/events.js`, `eventPresentation.js`, `eventMedia.js` | Map title, tagline, description, category, tracks, original announcement dates and venue to Events. Keep `sih-internal-2026`, `github-workshop` and `yukti-1.0`. Normalize `ML-STUDY-JAM` to `ml-study-jam` with its original ID as an exact alias. Keep SIH outcome unconfirmed and its elapsed registration unavailable. Review Yukti’s date before making the date public. |
| `public/assets/`, the event media allowlist, project/team records and page image references | Map verified assets to Media by canonical file key and record derivatives as distinct storage variants only if the future provider requires it. Create gallery records for approved Git/GitHub and ML photos in their current order. Reuse the workshop media across Home and Events. Exclude the cross-filed ML image, disputed Yukti files in `reference-media/` and unverified SIH photos from published records. |
| `src/data/projects.js` | Map `bbs-official-web` and `sih-eval-hub` to Projects. Use `categoryId`, year, stack and contributor credits. Retain the verified website repository. Keep the evaluation hub at prototype with empty public repository and demo fields. |
| `src/data/team.js`, `clubInfo.js` | Split the ten existing person IDs into member profiles and appointments. Map group, role, programme, duties, roster order and `FEATURED_LEADS` to appointments. Preserve a null portrait where the frontend uses initials. Confirm the academic-session date boundaries and active designation before switching the current session. Club-wide contacts belong in settings. |
| `src/data/areas.js`, `areaQuery.js` | Preserve `web-software`, `ai-ml`, `dsa` and `hackathons-innovation`. Map titles, taglines, overviews, topic and technology lists, and detailed activities. Keep `area`, `track` and `dept` as URL aliases and preserve the `/departments` route. |
| `src/data/home.js`, `about.js`, `stats.js`, `pillars.js`, Home/About pages | Map active headings, paragraphs, verified highlights, media and CTAs to typed Page Content sections. Derive list sections from their source collections. Keep terminal execution and section renderers in the frontend. Merge reused highlights and pillar copy intentionally. |
| `src/data/clubInfo.js`, `navigation.js`, `join.js`, `SystemModals.jsx` | Map confirmed contacts, logos, footer, membership availability, Privacy Charter and Code of Conduct to Site Settings. Keep organizing applications unavailable. Preserve the Join contribution catalogue until its own workflow is designed. |
| `src/data/seo.js`, `scripts/seo-prerender.mjs`, `index.html` | Map reviewed page and default metadata and the social image by reference. Canonical origin remains deployment configuration through `VITE_SITE_URL`. Keep legacy canonical and 404 rules in the frontend until transition. Review the Explore SEO description against the public area taxonomy. |
| Active static content has no verified announcement or achievement catalogue | Leave both collections empty until records are confirmed. Existing site statistics remain page highlights. |

Plan an idempotent import with a dry-run report that classifies additions, references and conflicts. Resolve Media first, then academic sessions, members, events, projects and technical areas. Resolve team appointments, galleries and pages/settings after their references exist. Upsert by stable identity with explicit on-insert fields, resolve references by those identities and report repeat runs and conflicts. A safe rerun must preserve administrator changes. Keep unknown dates, authors and timestamps unset until confirmed. Save source records as drafts and publish only after review. The importer and upload processing are later work.

## Deferred validation and administrator access

The foundation smoke checks cover startup, one dedicated local database, model validation, singleton enforcement and probe behavior. Defer wider coverage of Atlas, concurrent session changes, revision commits and rollback, migration reruns, verified-media policies, reverse proxies and browser behavior to their respective implementation or consolidated testing batches.

Batch 8 adds administrator provisioning, sessions, role permissions and audit ownership. See the [authentication and authorization design](authentication-and-authorization.md) for the additional collections and routes.
