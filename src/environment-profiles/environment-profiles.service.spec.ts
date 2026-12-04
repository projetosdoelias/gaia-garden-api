import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { getDefaultRanges, Metric } from './environment-profile.defaults';
import {
  EnvironmentProfilesService,
  PROFILE_SELECT,
} from './environment-profiles.service';

describe('EnvironmentProfilesService', () => {
  let service: EnvironmentProfilesService;

  const prisma = {
    environmentProfile: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    metricRange: {
      deleteMany: jest.fn(),
      createMany: jest.fn(),
    },
    habitat: {
      updateMany: jest.fn(),
    },
    // Interactive transaction: run the callback against the same mock.
    $transaction: jest.fn(
      (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(prisma),
    ),
  };

  const userId = 7;
  const profileId = 3;
  const ownedWhere = { id: profileId, userId, deletedAt: null };

  const vpd = {
    metric: Metric.VPD,
    lowMin: 0.4,
    idealMin: 0.8,
    idealMax: 1.2,
    highMax: 1.6,
  };
  const humidity = {
    metric: Metric.HUMIDITY,
    lowMin: 40,
    idealMin: 50,
    idealMax: 65,
    highMax: 75,
  };
  const mockProfile = {
    id: profileId,
    name: 'Vegetative',
    description: null,
    ranges: [vpd],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.environmentProfile.findFirst.mockReset();
    prisma.environmentProfile.updateMany.mockReset();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnvironmentProfilesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(EnvironmentProfilesService);
  });

  describe('PROFILE_SELECT', () => {
    it('never exposes internal columns (userId, deletedAt)', () => {
      expect(Object.keys(PROFILE_SELECT).sort()).toEqual(
        [
          'createdAt',
          'description',
          'id',
          'name',
          'ranges',
          'updatedAt',
        ].sort(),
      );
    });
  });

  describe('getDefaults', () => {
    it('returns the system defaults', () => {
      expect(service.getDefaults()).toEqual(getDefaultRanges());
    });
  });

  describe('findAll', () => {
    it('lists only the user’s non-deleted profiles, newest first', async () => {
      prisma.environmentProfile.findMany.mockResolvedValue([mockProfile]);

      expect(await service.findAll(userId)).toEqual([mockProfile]);
      expect(prisma.environmentProfile.findMany).toHaveBeenCalledWith({
        where: { userId, deletedAt: null },
        select: PROFILE_SELECT,
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findOne', () => {
    it('returns the profile with its ranges', async () => {
      prisma.environmentProfile.findFirst.mockResolvedValue(mockProfile);

      expect(await service.findOne(profileId, userId)).toEqual(mockProfile);
      expect(prisma.environmentProfile.findFirst).toHaveBeenCalledWith({
        where: ownedWhere,
        select: PROFILE_SELECT,
      });
    });

    it('404s for another user’s or a deleted profile', async () => {
      // The where clause (userId + deletedAt: null) excludes both.
      prisma.environmentProfile.findFirst.mockResolvedValue(null);

      await expect(service.findOne(profileId, 99)).rejects.toThrow(
        new NotFoundException('Environment profile not found'),
      );
      expect(prisma.environmentProfile.findFirst).toHaveBeenCalledWith({
        where: { id: profileId, userId: 99, deletedAt: null },
        select: PROFILE_SELECT,
      });
    });
  });

  describe('create', () => {
    const dto = { name: 'Vegetative', ranges: [vpd] };

    it('checks the name (case-insensitive) and creates with nested ranges', async () => {
      prisma.environmentProfile.findFirst.mockResolvedValue(null);
      prisma.environmentProfile.create.mockResolvedValue(mockProfile);

      expect(await service.create(userId, dto)).toEqual(mockProfile);
      expect(prisma.environmentProfile.findFirst).toHaveBeenCalledWith({
        where: {
          userId,
          deletedAt: null,
          name: { equals: 'Vegetative', mode: 'insensitive' },
        },
        select: { id: true },
      });
      expect(prisma.environmentProfile.create).toHaveBeenCalledWith({
        data: {
          name: 'Vegetative',
          description: undefined,
          user: { connect: { id: userId } },
          ranges: { create: [vpd] },
        },
        select: PROFILE_SELECT,
      });
    });

    it('409s when the user already has a profile with that name', async () => {
      prisma.environmentProfile.findFirst.mockResolvedValue({ id: 1 });

      await expect(service.create(userId, dto)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(prisma.environmentProfile.create).not.toHaveBeenCalled();
    });

    it('escapes LIKE wildcards so the name check is an exact match', async () => {
      prisma.environmentProfile.findFirst.mockResolvedValue(null);
      prisma.environmentProfile.create.mockResolvedValue(mockProfile);

      await service.create(userId, { name: '50%_a\\b', ranges: [vpd] });

      expect(prisma.environmentProfile.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            name: { equals: '50\\%\\_a\\\\b', mode: 'insensitive' },
          }) as object,
        }),
      );
    });

    it('strips unexpected fields from range rows', async () => {
      prisma.environmentProfile.findFirst.mockResolvedValue(null);
      prisma.environmentProfile.create.mockResolvedValue(mockProfile);

      await service.create(userId, {
        name: 'X',
        ranges: [{ ...vpd, profileId: 999 } as typeof vpd],
      });

      const [[args]] = prisma.environmentProfile.create.mock.calls as [
        [{ data: { ranges: unknown } }],
      ];
      expect(args.data.ranges).toEqual({ create: [vpd] });
    });
  });

  describe('update', () => {
    it('replaces all ranges inside the transaction when ranges is sent', async () => {
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 1 });
      prisma.environmentProfile.findFirst.mockResolvedValue({
        ...mockProfile,
        ranges: [humidity],
      });

      const result = await service.update(profileId, userId, {
        ranges: [humidity],
      });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.environmentProfile.updateMany).toHaveBeenCalledWith({
        where: ownedWhere,
        data: { name: undefined, description: undefined },
      });
      expect(prisma.metricRange.deleteMany).toHaveBeenCalledWith({
        where: { profileId },
      });
      expect(prisma.metricRange.createMany).toHaveBeenCalledWith({
        data: [{ ...humidity, profileId }],
      });
      // Deleted before re-created.
      expect(
        prisma.metricRange.deleteMany.mock.invocationCallOrder[0],
      ).toBeLessThan(prisma.metricRange.createMany.mock.invocationCallOrder[0]);
      expect(result.ranges).toEqual([humidity]);
    });

    it('leaves ranges untouched when ranges is not sent', async () => {
      prisma.environmentProfile.findFirst
        .mockResolvedValueOnce(null) // name check
        .mockResolvedValueOnce({ ...mockProfile, name: 'Flowering' });
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 1 });

      await service.update(profileId, userId, {
        name: 'Flowering',
        description: null,
      });

      expect(prisma.environmentProfile.updateMany).toHaveBeenCalledWith({
        where: ownedWhere,
        data: { name: 'Flowering', description: null },
      });
      expect(prisma.metricRange.deleteMany).not.toHaveBeenCalled();
      expect(prisma.metricRange.createMany).not.toHaveBeenCalled();
    });

    it('excludes the profile itself from the name check', async () => {
      prisma.environmentProfile.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockProfile);
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 1 });

      await service.update(profileId, userId, { name: 'Vegetative' });

      expect(prisma.environmentProfile.findFirst).toHaveBeenNthCalledWith(1, {
        where: {
          userId,
          deletedAt: null,
          name: { equals: 'Vegetative', mode: 'insensitive' },
          id: { not: profileId },
        },
        select: { id: true },
      });
    });

    it('409s on a name used by another of the user’s profiles (transaction rolls back)', async () => {
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 1 });
      prisma.environmentProfile.findFirst.mockResolvedValue({ id: 4 });

      await expect(
        service.update(profileId, userId, {
          name: 'Flowering',
          ranges: [vpd],
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.metricRange.deleteMany).not.toHaveBeenCalled();
      expect(prisma.metricRange.createMany).not.toHaveBeenCalled();
    });

    it('404s before checking the name for a profile the user does not own', async () => {
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 0 });
      prisma.environmentProfile.findFirst.mockResolvedValue({ id: 4 });

      await expect(
        service.update(profileId, 99, { name: 'Flowering' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.environmentProfile.findFirst).not.toHaveBeenCalled();
    });

    it('404s for another user’s or a deleted profile and writes no ranges', async () => {
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.update(profileId, 99, { ranges: [vpd] }),
      ).rejects.toThrow(new NotFoundException('Environment profile not found'));
      expect(prisma.environmentProfile.updateMany).toHaveBeenCalledWith({
        where: { id: profileId, userId: 99, deletedAt: null },
        data: { name: undefined, description: undefined },
      });
      expect(prisma.metricRange.deleteMany).not.toHaveBeenCalled();
      expect(prisma.metricRange.createMany).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('soft-deletes and clears activeProfileId on the user’s habitats in one transaction', async () => {
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 1 });
      prisma.habitat.updateMany.mockResolvedValue({ count: 2 });

      expect(await service.remove(profileId, userId)).toEqual({
        deleted: true,
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.environmentProfile.updateMany).toHaveBeenCalledWith({
        where: ownedWhere,
        data: { deletedAt: expect.any(Date) as Date },
      });
      expect(prisma.habitat.updateMany).toHaveBeenCalledWith({
        where: { activeProfileId: profileId, userId },
        data: { activeProfileId: null },
      });
    });

    it('404s for another user’s or an already-deleted profile without touching habitats', async () => {
      prisma.environmentProfile.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.remove(profileId, 99)).rejects.toThrow(
        new NotFoundException('Environment profile not found'),
      );
      expect(prisma.environmentProfile.updateMany).toHaveBeenCalledWith({
        where: { id: profileId, userId: 99, deletedAt: null },
        data: { deletedAt: expect.any(Date) as Date },
      });
      expect(prisma.habitat.updateMany).not.toHaveBeenCalled();
    });
  });
});
