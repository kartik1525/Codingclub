import { connection } from '../config/database.js';
import { ApiError } from '../utils/api-response.js';

const MAX_TRANSIENT_RETRIES = 3;

function isTransientTransactionError(error) {
  return typeof error?.hasErrorLabel === 'function' && (
    error.hasErrorLabel('TransientTransactionError') ||
    error.hasErrorLabel('UnknownTransactionCommitResult')
  );
}

export async function adminTransaction(operation) {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      return await connection.transaction(operation, {
        readPreference: 'primary',
        readConcern: { level: 'snapshot' },
        writeConcern: { w: 'majority' },
      });
    } catch (error) {
      if (error.code === 20 || error.codeName === 'IllegalOperation') {
        throw new ApiError(503, 'TRANSACTIONS_REQUIRED', 'This operation requires a MongoDB deployment with transaction support.');
      }
      if (attempt < MAX_TRANSIENT_RETRIES && isTransientTransactionError(error)) {
        continue;
      }
      throw error;
    }
  }
}
