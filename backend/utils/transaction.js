// ═══════════════════════════════════════════════════════════════
//  MongoDB Transaction Helper — utils/transaction.js
//
//  Uses multi-document transactions when connected to a replica set
//  (e.g., MongoDB Atlas). Falls back to compensating rollback when
//  running against a standalone instance or disconnected unit tests.
// ═══════════════════════════════════════════════════════════════

const mongoose = require('mongoose');

function isTransactionUnsupportedError(err) {
  if (!err) return false;
  if (err.code === 20 || err.codeName === 'IllegalOperation') return true;
  const msg = String(err.message || '');
  return /replica set|mongos|transactions are not supported/i.test(msg);
}

/**
 * Runs an async operation inside a MongoDB transaction when supported.
 * The callback receives `{ session, useTransaction }`:
 * - When `useTransaction` is true, pass `{ session }` to every query/write.
 * - When `useTransaction` is false, the caller is responsible for compensating
 *   rollback if a later write fails.
 */
async function runWithTransactionFallback(work) {
  const isConnected = mongoose.connection && mongoose.connection.readyState === 1;
  if (!isConnected || typeof mongoose.startSession !== 'function') {
    return work({ session: undefined, useTransaction: false });
  }

  let session;
  try {
    session = await mongoose.startSession();
  } catch (err) {
    if (isTransactionUnsupportedError(err)) {
      return work({ session: undefined, useTransaction: false });
    }
    throw err;
  }

  try {
    let result;
    await session.withTransaction(async () => {
      result = await work({ session, useTransaction: true });
    });
    return result;
  } catch (err) {
    if (isTransactionUnsupportedError(err)) {
      return work({ session: undefined, useTransaction: false });
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = { runWithTransactionFallback, isTransactionUnsupportedError };
