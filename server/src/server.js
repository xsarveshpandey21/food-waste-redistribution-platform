const env = require('./config/env');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { startExpiryJob } = require('./jobs/expireDonations');

async function start() {
  try {
    await connectDB(env.mongoUri);
    console.log(`[db] connected to ${env.mongoUri.replace(/\/\/[^@]*@/, '//***@')}`);
  } catch (err) {
    console.error(`[db] connection failed: ${err.message}`);
    console.error('    Is MongoDB running? Try `npm run db:local` in another terminal.');
    process.exit(1);
  }

  startExpiryJob();

  const server = app.listen(env.port, () => {
    console.log(`[server] listening on http://localhost:${env.port} (${env.nodeEnv})`);
  });

  const shutdown = async (signal) => {
    console.log(`[server] ${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
