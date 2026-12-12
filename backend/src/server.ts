import { app } from './app.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';

const server = app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});

/** Stops accepting connections, lets in-flight requests finish, then closes the database pool. */
function shutdown(signal: string): void {
  console.log(`${signal} received, shutting down`);
  server.close((error) => {
    void prisma.$disconnect().finally(() => process.exit(error ? 1 : 0));
  });
  // Never hang forever on a stuck connection.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
