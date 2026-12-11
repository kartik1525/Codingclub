# BBS Coding Club

The repository contains the public React website and a separate Express API. The administrator CMS has a reserved directory.

```text
client/            Public website, static assets, and Vite/SEO build
server/            Express API, MongoDB models, and provisioning scripts
admin/             Future CMS placeholder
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
| `npm run dev` | Start the public website and API together. |
| `npm run dev:client` | Run the website independently on port 5173. |
| `npm run dev:server` | Run the API independently on port 5000 by default. |
| `npm run start:server` | Start the API without file watching. |
| `npm run db:prepare` | Create MongoDB collections, validators and indexes. |
| `npm run admin:create` | Provision the first Super Admin with an interactive hidden-password prompt. |
| `npm run build` or `npm run build:client` | Write the public production site to `client/dist/`. |
| `npm run test:e2e` | Build the site and run the frontend Playwright suite. |

Copy `server/.env.example` to `server/.env`, set the dedicated development `MONGODB_URI`, and generate a unique `AUTH_CSRF_SECRET`. Set `ADMIN_ORIGIN` to the exact administrator frontend origin. Prepare the database before creating an administrator. Provisioning and other transactional account operations require a MongoDB replica set or an Atlas deployment that supports transactions. A standalone local database can serve the foundation probes and run database preparation. [Server setup](server/README.md)

Static hosts should install from the repository root, run `npm run build:client`, and publish `client/dist/`. Set `VITE_SITE_URL` to the real public origin in the build environment or `client/.env.production` to generate canonical metadata and the sitemap. The existing SPA fallback, route HTML, caching headers and local fonts ship with the site. External deployment settings still require an operator update.

- [Repository structure and deployment](docs/architecture/repository-structure.md)
- [Authentication, permissions and audit](docs/architecture/authentication-and-authorization.md)
- [MongoDB models and content migration plan](docs/architecture/backend-architecture.md)
