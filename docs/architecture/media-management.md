# Media Management & Cloudinary Integration (Batch 10)

## 1. Configuration & Environment Separation

Configure Cloudinary and upload limits in `server/.env` (see `server/.env.example`):

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (optional; if omitted, the server boots normally and upload/provider endpoints return `503 MEDIA_STORAGE_UNAVAILABLE`)
- `CLOUDINARY_ROOT_FOLDER` (default `bbs-coding-club`)
- `MEDIA_MAX_IMAGE_SIZE_MB` (default `10`)
- `MEDIA_MAX_BATCH_FILES` (default `20`)

Assets are partitioned by environment and category:

```text
{CLOUDINARY_ROOT_FOLDER}/
├── development/{events|galleries|projects|team|institutional|general}/{uuid}
└── production/{events|galleries|projects|team|institutional|general}/{uuid}
```

## 2. Upload Security & Sanitization Pipeline

Implemented in `server/src/services/image-pipeline.js` and `server/src/routes/admin/media.js`:
- **Format & Signature Verification**: Inspects magic bytes for JPEG, PNG, WebP, and AVIF; rejects SVG, HTML, executables, and MIME-spoofed files.
- **Decompression & Dimension Bounds**: Uses `sharp` with `limitInputPixels: 40_000_000` and bounds `16px <= width,height <= 8192px`.
- **EXIF Stripping**: Re-encodes images with `.rotate()` without `withMetadata()`, removing GPS/EXIF/IPTC metadata.
- **Deduplication**: Computes SHA-256 `checksum` on the sanitized buffer and checks active/archived `Media` records before uploading.
- **Upload Rate Limiting**: Enforces 20 upload requests/minute per authenticated administrator alongside CSRF and `Origin` checks.

## 3. Metadata, Lifecycle & Verification

- **Storage Lifecycle** (`storageLifecycle`): `uploading` | `active` | `archived` | `pending-deletion` | `deleted`.
- **Attribution Verification** (`verificationStatus`): `pending` | `verified` | `rejected` | `disputed`.
- Newly uploaded images start as `verificationStatus: "pending"` and `accessMode: "authenticated"`. They cannot be published until an administrator with `media:verify` marks them `verified`.

## 4. Draft Media Privacy & Responsive Delivery

- **Draft Privacy**: Pending/unverified Cloudinary uploads use `type: "authenticated"`. Public endpoints (`resolvePublicMediaMap`) filter for `verificationStatus: "verified"`, `storageLifecycle: "active"`, `accessMode: "public"`, `deletedAt: null`. Authenticated admin routes receive 15-minute signed preview URLs (`buildDeliveryUrl` with `allowPrivate: true`).
- **Verification Promotion**: Marking media `verified` promotes its Cloudinary `accessMode` to `upload` (`public`). Marking `rejected`/`disputed` restricts it back to `authenticated` only if no published content currently references it.
- **Responsive Presets** (`server/src/services/media-delivery.js`):
  - `thumbnail` (160px), `libraryPreview` (320px), `portrait` (400px), `eventCard` (640px), `galleryPreview` (800px), `largeContent` (1024px), `hero` (1400px), `galleryFull` (1920px).
  - Applies `f_auto,q_auto,c_limit` without upscaling past `media.width`.

## 5. Safe Replacement, Reference Integrity & Consistency

- **Replacement (`POST /api/v1/admin/media/:id/replace`)**: Uploads the replacement as a **new immutable Cloudinary asset** (`replaces` / `replacedBy`), leaving the original asset and all published snapshots/revisions intact.
- **Reference Integrity (`findMediaReferences`)**: Inspects active content collections (`Event`, `Gallery`, `Project`, `TeamMember`, `PageContent`, `Achievement`, `SiteSettings`) and historical `ContentRevision` snapshots. Deletion (`DELETE /:id`) is blocked with `409 RESOURCE_IN_USE` if any reference exists. Archival (`POST /:id/archive`) is blocked if referenced by currently published content.
- **Cross-System Consistency**: MongoDB transactions are never held open during Cloudinary network I/O. If MongoDB persistence fails after upload, compensating `destroyCloudinaryAsset` cleans up the provider asset. Deletions transition to `pending-deletion` before calling Cloudinary `destroy`.

## 6. Reconciliation CLI

```bash
npm run media:reconcile -- --dry-run
npm run media:reconcile -- --confirm-cleanup
```

Scans only `{rootFolder}/{envFolder}/` to report orphaned Cloudinary assets, missing provider assets, and `pending-deletion` records.

## 7. Batch 11 Migration Requirements

- Local static assets in `client/public/assets/` remain unchanged in Batch 10.
- Batch 11 will seed/upload verified local photographs (excluding disputed Yukti photography) into Cloudinary, create corresponding `Media` records, and map static data into MongoDB collections.
