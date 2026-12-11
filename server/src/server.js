import { once } from 'node:events';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createApp } from './app.js';
import { closeDatabase, connectDatabase, isDatabaseReady } from './config/database.js';
import { loadEnvironment } from './config/env.js';
import { createLogger } from './config/logger.js';
import { warmPasswordVerification } from './services/passwords.js';

export async function startServer(config, logger) {
  let server;
  try {
    await connectDatabase(config.mongoUri, logger);
    if (!(await isDatabaseReady())) throw new Error('Database did not respond to readiness ping.');
  } catch {
    await closeDatabase().catch(() => {});
    throw new Error('MongoDB connection failed. Check the dedicated database, authentication and network access.');
  }

  let stopping;
  try {
    await warmPasswordVerification();
  } catch {
    await closeDatabase().catch(() => {});
    throw new Error('Unable to initialize Argon2id password verification.');
  }
  try {
    server = createServer(createApp({
      clientOrigins: config.clientOrigins,
      adminOrigins: config.adminOrigins,
      csrfSecret: config.csrfSecret,
      secureCookies: config.nodeEnv === 'production',
      isReady: async () => !stopping && await isDatabaseReady() && !stopping,
      logger,
      cloudinary: config.cloudinary,
      mediaLimits: config.mediaLimits,
      nodeEnv: config.nodeEnv,
    }));
    const listening = once(server, 'listening');
    const host = config.nodeEnv === 'production' ? '0.0.0.0' : '127.0.0.1';
    server.listen(config.port, host);
    await listening;
    logger.info({ port: server.address().port }, 'API listening');
  } catch {
    await closeDatabase().catch(() => {});
    throw new Error('Unable to start the HTTP listener. Check the API port.');
  }

  function stop() {
    if (stopping) return stopping;
    stopping = (async () => {
      const forceClose = setTimeout(() => server.closeAllConnections(), 8_000);
      forceClose.unref();
      try {
        await new Promise((resolve, reject) => {
          server.close(error => error ? reject(error) : resolve());
        });
      } finally {
        clearTimeout(forceClose);
        await closeDatabase();
      }
    })();
    return stopping;
  }
  return { server, stop };
}

async function main() {
  let logger = createLogger();
  try {
    const config = loadEnvironment({ requireAuth: true });
    logger = createLogger(config.logLevel);
    const { server, stop } = await startServer(config, logger);
    async function shutdown(reason, exitCode = 0) {
      process.off('SIGINT', onInterrupt);
      process.off('SIGTERM', onTerminate);
      const deadline = setTimeout(() => {
        logger.error('Graceful shutdown timed out');
        process.exit(1);
      }, 12_000);
      deadline.unref();
      logger.info({ reason }, 'Shutting down API');
      try {
        await stop();
        process.exitCode = exitCode;
      } catch {
        logger.error('Graceful shutdown failed');
        process.exitCode = 1;
      } finally {
        clearTimeout(deadline);
      }
    }
    const onInterrupt = () => { void shutdown('SIGINT'); };
    const onTerminate = () => { void shutdown('SIGTERM'); };
    process.on('SIGINT', onInterrupt);
    process.on('SIGTERM', onTerminate);
    server.once('error', () => { void shutdown('HTTP listener error', 1); });
  } catch (error) {
    // Startup modules throw only operator-facing messages. Driver errors are handled at their source.
    logger.fatal(error.message);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
