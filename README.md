# BBS Coding Club

The repository contains the public React website and a separate Express API. The administrator CMS has a reserved directory.

```text
client/            Public website, static assets, and Vite/SEO build
server/            Express API, MongoDB models, and provisioning scripts
admin/             Standalone Admin CMS (React + Vite)
tests/frontend/    Playwright tests and visual baselines
docs/architecture/ Backend, repository and authentication guides
docs/implementation/ Batch reports and change history
docs/product/      Historical requirements and theme notes
reference-media/   Source photos held outside the public build
```

Use Node.js 22 or newer. Run commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm ci` or `npm install` | Install both workspaces from the single root lockfile. Use `npm ci` in CI. |
| `npm run dev` | Start the public website, admin CMS, and API together. |
| `npm run dev:client` | Run the public website independently on port 5173. |
| `npm run dev:admin` | Run the admin CMS independently on port 5174 (defaults to dev mock mode). |
| `npm run dev:server` | Run the API independently on port 5000 by default. |
| `npm run start:server` | Start the API without file watching. |
| `npm run db:prepare` | Create MongoDB collections, validators and indexes. |
| `npm run admin:create` | Provision the first Super Admin with an interactive hidden-password prompt. |
| `npm run build` or `npm run build:client` | Write the public production site to `client/dist/`. |
| `npm run build:admin` | Write the admin CMS production bundle to `admin/dist/`. |
| `npm run test:e2e` | Build the site and run the frontend Playwright suite. |

Copy `client/.env.example` to `client/.env` if you need custom frontend settings. By default (`VITE_CONTENT_SOURCE=static`), the public website runs offline using verified static data with no MongoDB or Cloudinary credentials required. Set `VITE_CONTENT_SOURCE=api` and `VITE_API_BASE_URL=http://localhost:5000/api/v1` to connect to the local Express API.

Copy `server/.env.example` to `server/.env`, set the dedicated development `MONGODB_URI`, and generate a unique `AUTH_CSRF_SECRET`. Set `ADMIN_ORIGIN` to the exact administrator frontend origin. Prepare the database before creating an administrator. Provisioning and other transactional account operations require a MongoDB replica set or an Atlas deployment that supports transactions. A standalone local database can serve the foundation probes and run database preparation. [Server setup](server/README.md)

Static hosts should install from the repository root, run `npm run build:client`, and publish `client/dist/`. Set `VITE_SITE_URL` to the real public origin in the build environment or `client/.env.production` to generate canonical metadata and the sitemap. The existing SPA fallback, route HTML, caching headers and local fonts ship with the site. External deployment settings still require an operator update.

- [Repository structure and deployment](docs/architecture/repository-structure.md)
- [Authentication, permissions and audit](docs/architecture/authentication-and-authorization.md)
- [MongoDB models and content migration plan](docs/architecture/backend-architecture.md)
- [Content management APIs & publishing workflow](docs/architecture/content-management-api.md)
- [Media management & Cloudinary integration](docs/architecture/media-management.md)
- [Frontend data integration & offline support](docs/architecture/frontend-data-integration.md)
- [Admin CMS foundation, authentication & dashboard](docs/architecture/admin-cms-foundation.md)
- [Admin CMS content management (Batch 14)](docs/architecture/admin-content-management.md)
- [Community, core team & volunteer recruitment (Batch 15)](docs/architecture/recruitment-and-volunteer-management.md)
- [Internal event registration & participants (Batch 15.1)](docs/architecture/event-registration-and-participants.md)
- [Event attendance & QR check-in (Batch 15.2)](docs/architecture/event-attendance-and-check-in.md)
