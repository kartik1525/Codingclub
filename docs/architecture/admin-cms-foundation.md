# Admin CMS Foundation, Authentication & Dashboard (Batch 13)

## 1. Workspace & Development Commands

The admin application is an independent npm workspace at `admin/`:
- `npm run dev:admin` — starts the admin CMS on `http://127.0.0.1:5174`
- `npm run dev:client` — starts the public website on `http://localhost:5173`
- `npm run dev` — runs `client`, `admin`, and `server` together
- `npm run build:admin` — builds production output to `admin/dist/`

## 2. Environment Configuration (`admin/.env.example`)

- `VITE_API_BASE_URL` (default `http://localhost:5000/api/v1`)
- `VITE_ADMIN_DATA_SOURCE` (`mock` in dev by default; `api` required in production)
- `VITE_PUBLIC_SITE_URL` (link target for "View Website")

Production builds enforce `isMockConfiguredInProd` rejection if `VITE_ADMIN_DATA_SOURCE=mock`, and Vite dead-code elimination excludes `admin/src/mocks/` from `admin/dist/`.

## 3. Authentication, CSRF & Session Architecture

- Integrates Batch 8 endpoints (`/auth/csrf`, `/auth/login`, `/auth/me`, `/auth/logout`, `/auth/logout-all`, `/auth/change-password`, `/auth/sessions`, `/auth/sessions/:sessionId`) using HTTP-only `SameSite=Strict` session cookies (`credentials: 'include'`).
- Stores `X-CSRF-Token` strictly in memory (`http-client.js`), never in `localStorage`.
- `ADMIN_ORIGIN` on the backend must match the exact admin origin (HTTPS required in production).
- Logout, forced/voluntary password change, and `401` responses clear `adminQueryClient` (`qc.clear()`).

## 4. Route Protection & RBAC

- **Guards (`RouteGuards.jsx`)**: `RequireAuth`, `RequirePasswordChangeRoute`, `GuestOnlyRoute` (with `getSafeReturnPath` open-redirect protection), `RequirePermission`.
- **RBAC (`permissions.js`)**: Synchronized with `server/src/constants/permissions.js` (`SUPER_ADMIN`, `ADMIN`, `EDITOR`, `VIEWER`) via `can()`, `canAny()`, `canAll()`. Frontend checks control UI visibility; backend `requirePermission` remains authoritative.

## 5. Design System, Layout & Reusable Components

- Palette: Institutional Navy (`#15214B`), Deep Blue (`#12184E`), Midnight Blue (`#121452`), Institutional Gold (`#FFC634`), with light/dark themes (`bbs-admin-theme`) and local `Poppins` + `Asap Condensed` WOFF2 fonts.
- Reusable primitives: `Primitives.jsx`, `StatusBadge.jsx` (icon + label for all content/verification/account states), `Feedback.jsx` (`ConfirmDialog`, `LoadingSkeleton`, `EmptyState`, `ErrorState`, `PermissionDeniedState`, `InlineAlert`), `ToastProvider.jsx`, `FormField.jsx` (`useUnsavedChangesWarning`), `DataTable.jsx`, and `AdminLayout.jsx` (collapsible sidebar + mobile `<dialog>` drawer).

## 6. Batch 14 Scope

Batch 14 will replace `ModulePlaceholderPage` routes with full CRUD, draft/publish, revision history, rollback, and media-library interfaces backed by Batch 9/10 APIs.
