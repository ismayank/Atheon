import { PrismaPg } from '@prisma/adapter-pg';
import type { PoolConfig } from 'pg';

export function pgAdapter(config: PoolConfig) {
  return new PrismaPg({
    ...config,
    // Prisma serializes datetime parameters as UTC without an offset and
    // decodes timestamptz wall times as UTC. Set this on every pool connection.
    onConnect: async (client) => {
      await client.query("SET TIME ZONE 'UTC'");
    },
  });
}
