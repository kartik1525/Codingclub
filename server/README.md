# BBS Coding Club API

The API runs independently of the React site. Use Node.js 22 or newer and a dedicated development MongoDB database.

## Run locally

Run these commands from the repository root in PowerShell.

```powershell
Set-Location server
npm ci
Copy-Item .env.example .env
```

Set `MONGODB_URI` in `server/.env`. For a local MongoDB service on its default port, use `mongodb://127.0.0.1:27017/bbs_coding_club_dev`. For MongoDB Atlas, use the cluster’s driver connection string with an explicit development database in the URI path. Create a dedicated development database user, allow your client’s IP in Atlas network access, and percent-encode special characters in credentials. Keep actual credentials in the ignored `.env` file or the environment. [Atlas connection instructions](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/)

```powershell
npm run db:prepare
npm run dev
```

`db:prepare` creates the collections, singleton validator and indexes. It can run again against the same prepared database. It leaves content untouched. Use `npm start` for regular startup. Development listens on `127.0.0.1:5000` by default. Run the React site with the existing `npm run dev` from the repository root in a separate shell.

| Environment setting | Behavior |
| --- | --- |
| `NODE_ENV` | `development` by default. Also accepts `test` and `production`. |
| `PORT` | Defaults to `5000`. |
| `MONGODB_URI` | Required. Supports local or Atlas URIs with an explicit, non-system database name. |
| `CLIENT_ORIGIN` | Exact HTTP(S) origin or comma-separated allowlist. Defaults to `http://localhost:5173` outside production and is required in production. |
| `LOG_LEVEL` | Defaults to `info`. Accepts `fatal`, `error`, `warn`, `info`, `debug`, `trace` and `silent`. |

Visit `http://127.0.0.1:5000/api/v1/health` for process liveness and `http://127.0.0.1:5000/api/v1/ready` for database readiness. Startup exits if configuration or the initial database connection fails. For future deployments, run database preparation separately with provisioning permissions. The runtime can use a narrower database role and binds to `0.0.0.0` in production.

See the [architecture and migration plan](../docs/backend-architecture.md) for collection and API conventions.
