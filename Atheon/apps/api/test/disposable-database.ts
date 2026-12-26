import { createRequire } from 'node:module';
import { readdir, readFile } from 'node:fs/promises';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { pgAdapter } from '../src/prisma/pg-adapter.js';

/** Run the checked-in migration chain in memory; never use application credentials. */
export async function disposableDatabase({ nonUtcClock = false } = {}) {
  const require = createRequire(import.meta.url);
  const cli = createRequire(require.resolve('prisma/package.json'));
  const dev = createRequire(cli.resolve('@prisma/dev'));
  const { PGlite } = dev('@electric-sql/pglite');
  const { PGLiteSocketServer } = dev('@electric-sql/pglite-socket');
  const db = await PGlite.create();
  const host = '127.0.0.1';
  const server = new PGLiteSocketServer({
    db,
    host,
    port: 0,
    maxConnections: 4,
  });
  const root = new URL('../prisma/migrations/', import.meta.url);
  for (const dir of (await readdir(root, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()) {
    await db.exec(
      await readFile(new URL(`${dir}/migration.sql`, root), 'utf8'),
    );
  }
  const listening = new Promise<number>((resolve) =>
    server.addEventListener(
      'listening',
      (e: CustomEvent<{ port: number }>) => resolve(e.detail.port),
      { once: true },
    ),
  );
  if (nonUtcClock) await db.exec("SET TIME ZONE 'Asia/Kolkata'");
  await server.start();
  const client = new PrismaClient({
    adapter: pgAdapter({
      host,
      port: await listening,
      user: 'postgres',
      database: 'postgres',
      ssl: false,
      max: 4,
    }),
    transactionOptions: { maxWait: 15000, timeout: 20000 },
  });
  return {
    client,
    close: async () => {
      try {
        await client.$disconnect();
      } finally {
        await server.stop();
        await db.close();
      }
    },
  };
}
