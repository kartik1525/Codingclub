import { pathToFileURL } from 'node:url';
import { getCloudinaryClient } from '../src/config/cloudinary.js';
import { closeDatabase, connectDatabase } from '../src/config/database.js';
import { loadEnvironment } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import { Media } from '../src/models/media.js';
import { destroyCloudinaryAsset } from '../src/services/media-storage.js';

async function listCloudinaryPrefix(client, prefix, type) {
  const resources = [];
  let nextCursor;
  do {
    const page = await client.api.resources({
      type,
      prefix,
      resource_type: 'image',
      max_results: 500,
      next_cursor: nextCursor,
    });
    resources.push(...(page.resources ?? []));
    nextCursor = page.next_cursor;
  } while (nextCursor);
  return resources;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const confirmCleanup = args.has('--confirm-cleanup');
  const dryRun = !confirmCleanup || args.has('--dry-run');

  const config = loadEnvironment();
  const logger = createLogger(config.logLevel);
  const client = getCloudinaryClient(config.cloudinary);
  const envFolder = config.nodeEnv === 'production' ? 'production' : 'development';
  const scopePrefix = `${config.cloudinary.rootFolder}/${envFolder}/`;

  await connectDatabase(config.mongoUri, logger);
  try {
    const [publicAssets, authAssets, dbRecords] = await Promise.all([
      listCloudinaryPrefix(client, scopePrefix, 'upload'),
      listCloudinaryPrefix(client, scopePrefix, 'authenticated'),
      Media.find({ storageProvider: 'cloudinary', storageKey: { $regex: `^${scopePrefix}` } }).lean(),
    ]);

    const providerAssets = [...publicAssets, ...authAssets];
    const providerIds = new Set(providerAssets.map(a => a.public_id));
    const dbByKey = new Map(dbRecords.map(r => [r.storageKey, r]));

    const orphanedProvider = providerAssets.filter(a => !dbByKey.has(a.public_id));
    const missingInProvider = dbRecords.filter(r => r.deletedAt == null && !providerIds.has(r.storageKey));
    const pendingDeletion = dbRecords.filter(r => r.storageLifecycle === 'pending-deletion');

    logger.info({
      scopePrefix,
      dryRun,
      providerCount: providerAssets.length,
      dbCount: dbRecords.length,
      orphanedProviderCount: orphanedProvider.length,
      missingInProviderCount: missingInProvider.length,
      pendingDeletionCount: pendingDeletion.length,
    }, 'Media reconciliation scan complete');

    if (!dryRun) {
      for (const record of pendingDeletion) {
        await destroyCloudinaryAsset({
          publicId: record.cloudinaryPublicId || record.storageKey,
          accessMode: record.accessMode === 'authenticated' ? 'authenticated' : 'upload',
          cloudinaryCfg: config.cloudinary,
        });
        await Media.updateOne(
          { _id: record._id },
          { $set: { storageLifecycle: 'deleted', deletedAt: new Date() } },
        );
      }
      logger.info({ cleanedPendingDeletions: pendingDeletion.length }, 'Pending deletions reconciled');
    }
  } finally {
    await closeDatabase().catch(() => {});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
