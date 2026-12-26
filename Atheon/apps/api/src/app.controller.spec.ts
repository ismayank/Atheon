import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import type { PrismaService } from './prisma/prisma.service.js';

describe('database health', () => {
  const query = vi.fn();
  const controller = new AppController(
    new AppService({ $queryRaw: query } as unknown as PrismaService),
  );

  beforeEach(() => {
    query.mockReset();
  });

  it('reports a connected database after a successful probe', async () => {
    query.mockResolvedValue([]);
    await expect(controller.getHello()).resolves.toEqual({
      message: 'Atheon API is running!',
      database: 'connected',
    });
    expect(query).toHaveBeenCalledOnce();
  });

  it('does not report healthy if the probe fails', async () => {
    query.mockRejectedValue(new Error('database unavailable'));
    await expect(controller.getHello()).rejects.toThrow('database unavailable');
  });
});
