# Frontend Data Integration & Offline Support (Batch 12)

## 1. Content Modes (`VITE_CONTENT_SOURCE`)

Configured centrally in `client/src/data/providers/content-provider.js` via `client/.env`:

- **`static` (default)**: Uses existing verified institutional static data (`client/src/data/*.js`) via `static.provider.js`. Makes zero backend requests, requires no MongoDB or Cloudinary credentials, and renders synchronously via `initialData` in query hooks.
- **`api`**: Fetches published snapshots from the Express backend (`VITE_API_BASE_URL`, default `http://localhost:5000/api/v1`) via `api.provider.js` and `public-api.js`. Displays explicit loading, error+retry, and empty states without silently falling back to stale static content.

## 2. Data-Access Architecture

```text
client/src/
├── api/
│   ├── api-errors.js       # ApiClientError & HTTP status normalization (400/404/429/500/503)
│   ├── http-client.js      # Fetch wrapper, timeout, AbortSignal, credentials: 'omit'
│   └── public-api.js       # /api/v1/public/* endpoint calls
├── data/
│   ├── adapters/normalize.js
│   ├── fixtures/api-fixtures.js  # Dev-only fixture contracts
│   └── providers/
│       ├── content-provider.js
│       ├── static.provider.js
│       └── api.provider.js
├── hooks/queries/          # TanStack Query hooks + API-only prefetch helpers
└── lib/
    ├── queryClient.js      # Stale/GC times & bounded retries (no retry on 4xx)
    └── queryKeys.js        # Structured cache keys
```

## 3. TanStack Query Caching Defaults

| Resource | `staleTime` | `gcTime` |
| --- | ---: | ---: |
| `home` | 5 min | 30 min |
| `events` / `eventDetails` | 2 min | 30 min |
| `galleries` / `galleryDetails` | 10 min | 60 min |
| `projects` / `projectDetails` | 10 min | 60 min |
| `team` / `academicSessions` | 15 min | 60 min |
| `technicalAreas` | 30 min | 60 min |
| `about` | 30 min | 60 min |
| `siteSettings` | 15 min | 60 min |
| `announcements` | 1 min | 15 min |

## 4. Responsive Media & Normalized Contracts

`ResponsivePicture.jsx` supports both local optimized WebP assets (`widths`, `maxWidth`, `sizes`) and API-provided `media.variants` maps without constructing Cloudinary URLs in React components. Missing or failed images degrade gracefully to `fallback` (or initials in `MemberPortrait.jsx`).

## 5. SEO & Dynamic Activation

- In `static` mode, `scripts/seo-prerender.mjs` continues to generate crawler-readable route HTML, `robots.txt`, and optional `sitemap.xml` without requiring MongoDB or Cloudinary at build time.
- Client-side `useRouteMeta` in `App.jsx` keeps `document.title` and meta descriptions synchronized during SPA navigation.
- **Activating API mode in production**: Once Batch 11 migration is complete, set `VITE_CONTENT_SOURCE=api` and `VITE_API_BASE_URL=https://<api-origin>/api/v1` in the client build environment.

## 6. Batch 11 Migration Mapping

| Static Source | Target MongoDB Model | Public API Endpoint |
| --- | --- | --- |
| `clubInfo.js`, `navigation.js` | `SiteSettings` | `GET /public/settings` |
| `home.js`, `stats.js`, `pillars.js` | `PageContent` (`home`) | `GET /public/home` |
| `about.js` | `PageContent` (`about`) | `GET /public/about` |
| `areas.js` | `TechnicalArea` | `GET /public/technical-areas` |
| `events.js`, `eventMedia.js` | `Event`, `Gallery`, `Media` | `GET /public/events`, `GET /public/galleries` |
| `projects.js` | `Project`, `Media` | `GET /public/projects` |
| `team.js` | `TeamMember`, `TeamAppointment`, `AcademicSession` | `GET /public/team`, `GET /public/academic-sessions` |
