import type { PrismaService } from '../prisma/prisma.service.js';
import { ProfileService } from './profile.service.js';

describe('partial profile writes', () => {
  const user = {
    id: 'member',
    displayName: 'Original',
    avatarUrl: 'https://example.org/old.jpg',
  };
  const profile = {
    dateOfBirth: new Date('1999-07-01T00:00:00Z'),
    heightCm: { toNumber: () => 178.25 },
    gender: null,
    activityLevel: 'VERY_ACTIVE',
  };
  const tx = {
    user: { findUnique: vi.fn(), update: vi.fn() },
    userProfile: { upsert: vi.fn() },
  };
  const transaction = vi.fn((callback: (db: typeof tx) => unknown) =>
    callback(tx),
  );
  const service = new ProfileService({
    $transaction: transaction,
  } as unknown as PrismaService);

  beforeEach(() => {
    vi.clearAllMocks();
    tx.user.findUnique.mockResolvedValue(user);
    tx.user.update.mockImplementation(({ data }) => ({ ...user, ...data }));
    tx.userProfile.upsert.mockImplementation(({ update }) => ({
      ...profile,
      ...update,
    }));
  });

  it('updates only supplied fields across the user and profile rows', async () => {
    const result = await service.updateProfile(user.id, {
      displayName: 'Updated',
      gender: 'Male',
    });
    expect(transaction).toHaveBeenCalledOnce();
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { displayName: 'Updated' },
    });
    expect(tx.userProfile.upsert).toHaveBeenCalledWith({
      where: { userId: user.id },
      create: { userId: user.id, gender: 'Male' },
      update: { gender: 'Male' },
    });
    expect(result.user).toEqual({
      displayName: 'Updated',
      avatarUrl: user.avatarUrl,
    });
    expect(result.profile).toEqual({
      dateOfBirth: '1999-07-01',
      heightCm: 178.25,
      gender: 'Male',
      activityLevel: 'VERY_ACTIVE',
    });
  });

  it.each(['2000-02-29', null])(
    'accepts a valid date or an explicit clear: %s',
    async (dateOfBirth) => {
      const result = await service.updateProfile(user.id, { dateOfBirth });
      expect(result.profile.dateOfBirth).toBe(dateOfBirth);
      expect(tx.user.update).not.toHaveBeenCalled();
      expect(tx.userProfile.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          update: {
            dateOfBirth: dateOfBirth
              ? new Date('2000-02-29T00:00:00.000Z')
              : null,
          },
        }),
      );
    },
  );

  it('does not create orphan profile data for a missing account', async () => {
    tx.user.findUnique.mockResolvedValue(null);
    await expect(
      service.updateProfile(user.id, { heightCm: 170 }),
    ).rejects.toMatchObject({ status: 404 });
    expect(tx.userProfile.upsert).not.toHaveBeenCalled();
  });
});
