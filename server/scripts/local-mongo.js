/*
 * Starts a persistent local MongoDB on 127.0.0.1:27017 using mongodb-memory-server's binary.
 * For machines without MongoDB installed. Data persists in server/.mongo-data.
 * Not for production — use MongoDB Atlas or a managed instance there.
 */
const fs = require('fs');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

const port = Number(process.env.LOCAL_MONGO_PORT) || 27017;
const dbPath = path.resolve(__dirname, '../.mongo-data');

(async () => {
  fs.mkdirSync(dbPath, { recursive: true });
  console.log('[local-mongo] starting (first run downloads the mongod binary, ~1 min)...');
  const server = await MongoMemoryServer.create({
    instance: { port, ip: '127.0.0.1', dbPath, storageEngine: 'wiredTiger' },
  });
  console.log(`[local-mongo] running at ${server.getUri()} (data: ${dbPath})`);
  console.log('[local-mongo] keep this terminal open. Ctrl+C to stop.');

  const stop = async () => {
    await server.stop({ doCleanup: false });
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
})().catch((err) => {
  console.error('[local-mongo] failed:', err.message);
  process.exit(1);
});
