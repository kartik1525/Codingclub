import { connection } from '../config/database.js';
import { ApiError } from '../utils/api-response.js';

export async function adminTransaction(operation) {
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
    throw error;
  }
}
