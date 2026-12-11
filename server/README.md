# BBS Coding Club API

The API runs independently of the React site. Use Node.js 22 or newer and a dedicated development MongoDB database. Install dependencies from the repository root.

## Run locally

Run these commands from the repository root in PowerShell.

```powershell
npm ci
Copy-Item server/.env.example server/.env
```

Set `MONGODB_URI` in `server/.env`. For a local MongoDB service on its default port, use `mongodb://127.0.0.1:27017/bbs_coding_club_dev`. For MongoDB Atlas, use the cluster’s driver connection string with an explicit development database in the URI path. Create a dedicated development database user, allow your client’s IP in Atlas network access, and percent-encode special characters in credentials. Keep actual credentials in the ignored `.env` file or the environment. [Atlas connection instructions](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)

```powershell
npm run db:prepare
npm run dev:server
```

`db:prepare` creates the collections, singleton validator and indexes. It can run again against the same prepared database. It leaves content untouched. Use `npm run start:server` for regular startup. Development listens on `127.0.0.1:5000` by default. Use `npm run dev:client` to start the website in a separate shell, or `npm run dev` to run both together.

| Environment setting | Behavior |
| --- | --- |
| `NODE_ENV` | `development` by default. Also accepts `test` and `production`. |
| `PORT` | Defaults to `5000`. |
| `MONGODB_URI` | Required. Supports local or Atlas URIs with an explicit, non-system database name. |
| `CLIENT_ORIGIN` | Exact HTTP(S) origin or comma-separated allowlist. Defaults to `http://localhost:5173` outside production and is required in production. |
| `ADMIN_ORIGIN` | Exact trusted admin frontend origin or allowlist. Defaults to `http://localhost:5174` outside production. Set HTTPS origins in production. |
| `AUTH_CSRF_SECRET` | Required at runtime. Generate 32 random bytes encoded as base64url with the command in `.env.example`. |
| `LOG_LEVEL` | Defaults to `info`. Accepts `fatal`, `error`, `warn`, `info`, `debug`, `trace` and `silent`. |

Visit `http://127.0.0.1:5000/api/v1/health` for process liveness and `http://127.0.0.1:5000/api/v1/ready` for database readiness. Startup exits if configuration or the initial database connection fails. For future deployments, run database preparation separately with provisioning permissions. The runtime can use a narrower database role and binds to `0.0.0.0` in production.

Run `npm run admin:create` from the root to provision the initial Super Admin. Use a MongoDB replica set for the command and other transactional operations. The dedicated standalone service can still create the schemas and run the process and database probes.

See the [architecture and migration plan](../docs/architecture/backend-architecture.md) and the [authentication guide](../docs/architecture/authentication-and-authorization.md).
