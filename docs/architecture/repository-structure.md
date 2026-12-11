# Repository structure

The root is a private npm workspace with `client` and `server`. One lockfile covers both. Run `npm ci` at the root for a clean install. The future CMS has a placeholder in `admin/`.

| Location | Contents |
| --- | --- |
| `client/src/`, `client/public/` | Existing website and public assets. Event and team files retain their URL paths under `/assets/`. Local fonts remain under `/fonts/`. |
| `client/` | Vite, Tailwind, PostCSS, Oxlint and the public environment template. |
| `client/scripts/` | SEO generation. It resolves `client/dist/` relative to the script and loads Vite’s production environment. |
| `server/` | API, backend dependencies, database preparation and administrator provisioning. |
| `tests/frontend/` | Existing Playwright tests and snapshot folders. The root config previews the client workspace. Future backend and integration checks can use sibling directories. |
| `tests/artifacts/` | Ignored local browser output and the relocated debug log. |
| `docs/architecture/`, `docs/implementation/`, `docs/product/` | Architecture decisions, implementation history, and historical requirements and theme notes. Paths in old reports describe their original batch. Place future test plans under `docs/testing/`. |
| `reference-media/unverified/` | Disputed media held outside the public build. |

The frontend and API still run independently with npm workspace commands. `npm run dev` runs both with named output and stops the other process when either exits. The backend has its own `.env`; Vite reads public `VITE_*` variables from the client workspace. Keep all server secrets out of Vite variables.

## Deploying later

Set the install directory to the repository root, the frontend build command to `npm run build:client` and the publish directory to `client/dist`. Configure `VITE_SITE_URL` for the public HTTPS origin. The output contains route-specific HTML, `404.html`, robots directives, canonical metadata and a sitemap when the origin is configured. If the host does not interpret `_redirects` and `_headers`, add equivalent SPA fallback and cache rules there. Keep the API and, later, the admin frontend on the same HTTPS site for the authentication cookie policy. Hosting configuration managed outside the repository is pending.
