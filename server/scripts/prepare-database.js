import { closeDatabase, connectDatabase, connection } from '../src/config/database.js';
import { loadEnvironment } from '../src/config/env.js';
import { createLogger } from '../src/config/logger.js';
import * as models from '../src/models/index.js';
import { SITE_SETTINGS_ID } from '../src/models/site-settings.js';

async function verifySingletonCollection() {
  const name = models.SiteSettings.collection.name;
  await models.SiteSettings.createCollection();
  const existing = await connection.db.listCollections({ name }).next();
  const options = existing?.options;
  const mongoSchema = options?.validator?.$jsonSchema;
  const ids = mongoSchema?.properties?._id?.enum;
  if (!mongoSchema?.required?.includes('_id') || ids?.length !== 1 || ids[0] !== SITE_SETTINGS_ID ||
    (options.validationLevel ?? 'strict') !== 'strict' || (options.validationAction ?? 'error') !== 'error') {
    throw new Error('Singleton validator is missing or incorrect.');
  }
}

let logger = createLogger();
let phase = 'configuration';
try {
  const config = loadEnvironment();
  logger = createLogger(config.logLevel);
  phase = 'connection';
  await connectDatabase(config.mongoUri, logger);
  phase = 'site_settings singleton validator';
  await verifySingletonCollection();
  for (const Model of Object.values(models)) {
    phase = `collection and indexes for ${Model.collection.name}`;
    if (Model !== models.SiteSettings) await Model.createCollection();
    await Model.createIndexes();
  }
  logger.info({ collections: Object.keys(models).length }, 'Database schema prepared');
} catch (error) {
  if (phase === 'configuration') logger.fatal(error.message);
  else logger.fatal({ phase }, 'Database preparation failed. Check target permissions and existing collection constraints.');
  process.exitCode = 1;
} finally {
  await closeDatabase().catch(() => {
    logger.error('Unable to close MongoDB connection');
    process.exitCode = 1;
  });
}
