import mongoose from 'mongoose';

export const connection = mongoose.connection;
let stopMonitoring;

export async function connectDatabase(uri, logger) {
  stopMonitoring?.();
  const connected = () => logger.info('MongoDB connection available');
  const disconnected = () => logger.warn('MongoDB connection unavailable');
  const failed = () => logger.warn('MongoDB reported a connection error');
  connection.on('connected', connected);
  connection.on('disconnected', disconnected);
  connection.on('error', failed);
  stopMonitoring = () => {
    connection.off('connected', connected);
    connection.off('disconnected', disconnected);
    connection.off('error', failed);
    stopMonitoring = undefined;
  };
  await mongoose.connect(uri, {
    autoCreate: false,
    autoIndex: false,
    bufferCommands: false,
    minPoolSize: 0,
    maxPoolSize: 10,
    maxIdleTimeMS: 30_000,
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    waitQueueTimeoutMS: 2_000,
  });
}

export async function isDatabaseReady() {
  if (connection.readyState !== 1 || !connection.db) return false;
  try {
    await connection.db.command({ ping: 1 }, { timeoutMS: 1_500 });
    return true;
  } catch {
    return false;
  }
}

export async function closeDatabase() {
  try {
    await mongoose.disconnect();
  } finally {
    stopMonitoring?.();
  }
}
