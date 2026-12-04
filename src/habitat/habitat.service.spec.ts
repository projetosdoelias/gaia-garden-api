import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { HABITAT_SELECT, HabitatService } from './habitat.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  getDefaultRanges,
  Metric,
  resolveEffectiveRanges,
} from '../environment-profiles/environment-profile.defaults';

const ALL_DEFAULT = getDefaultRanges().map((r) => ({
  ...r,
  source: 'default',
}));

describe('HabitatService', () => {
  let service: HabitatService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HabitatService,
        {
          provide: PrismaService,
          useValue: {
            habitat: {
              create: jest.fn(),
              findMany: jest.fn(),
              findFirst: jest.fn(),
              updateMany: jest.fn(),
              deleteMany: jest.fn(),
            },
            environmentProfile: {
              findFirst: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<HabitatService>(HabitatService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a habitat linked to a user', async () => {
      const dto = { title: 'My Terrarium', description: 'A test terrarium' };
      const userId = 1;
      const mockHabitat = {
        id: 1,
        ...dto,
        userId,
        activeProfileId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.spyOn(prisma.habitat, 'create').mockResolvedValue(mockHabitat);

      const result = await service.create({ ...dto, userId });

      expect(result).toEqual(mockHabitat);
      expect(prisma.habitat.create).toHaveBeenCalledWith({
        data: {
          title: 'My Terrarium',
          description: 'A test terrarium',
          user: { connect: { id: userId } },
        },
      });
    });

    it('should create a habitat without description', async () => {
      const dto = { title: 'Minimal Terrarium' };
      const userId = 1;

      jest.spyOn(prisma.habitat, 'create').mockResolvedValue({} as any);

      await service.create({ ...dto, userId });

      expect(prisma.habitat.create).toHaveBeenCalledWith({
        data: {
          title: 'Minimal Terrarium',
          description: undefined,
          user: { connect: { id: userId } },
        },
      });
    });
  });

  describe('findAll', () => {
    it('should return all habitats for a given user', async () => {
      const userId = 1;
      const mockHabitats = [
        {
          id: 1,
          title: 'Habitat 1',
          userId,
          activeProfileId: null,
          activeProfile: null,
        },
        {
          id: 2,
          title: 'Habitat 2',
          userId,
          activeProfileId: null,
          activeProfile: null,
        },
      ];

      jest
        .spyOn(prisma.habitat, 'findMany')
        .mockResolvedValue(mockHabitats as any);

      const result = await service.findAll(userId);

      expect(result).toEqual(
        mockHabitats.map((h) => ({ ...h, effectiveRanges: ALL_DEFAULT })),
      );
      expect(prisma.habitat.findMany).toHaveBeenCalledWith({
        where: { userId },
        select: HABITAT_SELECT,
      });
    });

    it('should return an empty array when user has no habitats', async () => {
      jest.spyOn(prisma.habitat, 'findMany').mockResolvedValue([]);

      const result = await service.findAll(999);

      expect(result).toEqual([]);
    });

    it('should not return habitats from other users', async () => {
      jest.spyOn(prisma.habitat, 'findMany').mockResolvedValue([]);

      const result = await service.findAll(2);

      expect(result).toEqual([]);
      expect(prisma.habitat.findMany).toHaveBeenCalledWith({
        where: { userId: 2 },
        select: HABITAT_SELECT,
      });
    });
  });

  describe('findOne', () => {
    it('should return a habitat when it belongs to the user', async () => {
      const mockHabitat = {
        id: 1,
        title: 'Habitat 1',
        userId: 1,
        activeProfileId: null,
        activeProfile: null,
      };

      jest
        .spyOn(prisma.habitat, 'findFirst')
        .mockResolvedValue(mockHabitat as any);

      const result = await service.findOne(1, 1);

      expect(result).toEqual({ ...mockHabitat, effectiveRanges: ALL_DEFAULT });
      expect(prisma.habitat.findFirst).toHaveBeenCalledWith({
        where: { id: 1, userId: 1 },
        select: HABITAT_SELECT,
      });
    });

    it('should return null when habitat does not belong to the user', async () => {
      jest.spyOn(prisma.habitat, 'findFirst').mockResolvedValue(null);

      const result = await service.findOne(1, 2);

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update a habitat when it belongs to the user', async () => {
      const updateDto = { title: 'Updated Title' };
      const mockUpdateResult = { count: 1 };

      jest
        .spyOn(prisma.habitat, 'updateMany')
        .mockResolvedValue(mockUpdateResult);

      const result = await service.update(1, 1, updateDto);

      expect(result).toEqual(mockUpdateResult);
      expect(prisma.habitat.updateMany).toHaveBeenCalledWith({
        where: { id: 1, userId: 1 },
        data: { title: 'Updated Title' },
      });
    });
    describe('remove', () => {
      it('should delete a habitat when it belongs to the user', async () => {
        const mockDeleteResult = { count: 1 };

        jest
          .spyOn(prisma.habitat, 'deleteMany')
          .mockResolvedValue(mockDeleteResult);

        const result = await service.remove(1, 1);

        expect(result).toEqual(mockDeleteResult);
        expect(prisma.habitat.deleteMany).toHaveBeenCalledWith({
          where: { id: 1, userId: 1 },
        });
      });

      it('should delete nothing when habitat does not belong to the user', async () => {
        const mockDeleteResult = { count: 0 };

        jest
          .spyOn(prisma.habitat, 'deleteMany')
          .mockResolvedValue(mockDeleteResult);

        const result = await service.remove(1, 2);

        expect(result).toEqual({ count: 0 });
      });
    });
  });

  it('should update nothing when habitat does not belong to the user', async () => {
    const updateDto = { title: 'Should Not Update' };
    const mockUpdateResult = { count: 0 };

    jest
      .spyOn(prisma.habitat, 'updateMany')
      .mockResolvedValue(mockUpdateResult);

    const result = await service.update(1, 2, updateDto);

    expect(result).toEqual({ count: 0 });
  });
});

describe('HabitatService (environment profiles)', () => {
  let service: HabitatService;
  const prisma = {
    habitat: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
    environmentProfile: { findFirst: jest.fn() },
  };

  const habitatId = 1;
  const userId = 7;
  const profileId = 3;
  const vpd = {
    metric: Metric.VPD,
    lowMin: 0.5,
    idealMin: 0.9,
    idealMax: 1.3,
    highMax: 1.7,
  };
  const habitatWith = (activeProfileId: number | null) => ({
    id: habitatId,
    title: 'Tent A',
    userId,
    activeProfileId,
    activeProfile:
      activeProfileId === null
        ? null
        : {
            id: activeProfileId,
            name: 'P',
            description: null,
            deletedAt: null as Date | null,
            ranges: [vpd],
          },
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [HabitatService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(HabitatService);
  });

  describe('HABITAT_SELECT', () => {
    it('never exposes userId (habitat) or deletedAt (profile)', () => {
      expect(Object.keys(HABITAT_SELECT)).not.toContain('userId');
      expect(Object.keys(HABITAT_SELECT.activeProfile.select)).not.toContain(
        'userId',
      );
    });

    it('drops the internal deletedAt from the returned activeProfile', async () => {
      prisma.habitat.findFirst.mockResolvedValue(habitatWith(profileId));

      const result = await service.findOne(habitatId, userId);

      expect(result?.activeProfile).not.toHaveProperty('deletedAt');
    });
  });

  describe('effectiveRanges on reads', () => {
    it('merges a partial active profile with the defaults (list)', async () => {
      prisma.habitat.findMany.mockResolvedValue([habitatWith(profileId)]);

      const [result] = await service.findAll(userId);

      expect(result.effectiveRanges).toEqual(resolveEffectiveRanges([vpd]));
      expect(result.effectiveRanges.map((r) => r.source)).toEqual([
        'profile',
        'default',
        'default',
      ]);
    });

    it('treats a soft-deleted active profile as no profile', async () => {
      const stale = habitatWith(profileId);
      prisma.habitat.findFirst.mockResolvedValue({
        ...stale,
        activeProfile: { ...stale.activeProfile, deletedAt: new Date() },
      });

      const result = await service.findOne(habitatId, userId);

      expect(result?.activeProfileId).toBeNull();
      expect(result?.activeProfile).toBeNull();
      expect(result?.effectiveRanges).toEqual(ALL_DEFAULT);
    });

    it('does not expose deletedAt on a live active profile', async () => {
      prisma.habitat.findFirst.mockResolvedValue(habitatWith(profileId));

      const result = await service.findOne(habitatId, userId);

      expect(result?.activeProfile).toEqual({
        id: profileId,
        name: 'P',
        description: null,
        ranges: [vpd],
      });
    });

    it('uses only defaults when no profile is active (get)', async () => {
      prisma.habitat.findFirst.mockResolvedValue(habitatWith(null));

      const result = await service.findOne(habitatId, userId);

      expect(result?.activeProfile).toBeNull();
      expect(result?.effectiveRanges).toEqual(ALL_DEFAULT);
    });
  });

  describe('setActiveProfile', () => {
    it('sets the profile and returns the habitat with effectiveRanges', async () => {
      prisma.habitat.findFirst
        .mockResolvedValueOnce({ id: habitatId })
        .mockResolvedValueOnce(habitatWith(profileId));
      prisma.environmentProfile.findFirst.mockResolvedValue({ id: profileId });
      prisma.habitat.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.setActiveProfile(
        habitatId,
        userId,
        profileId,
      );

      expect(prisma.environmentProfile.findFirst).toHaveBeenCalledWith({
        where: { id: profileId, userId, deletedAt: null },
        select: { id: true },
      });
      expect(prisma.habitat.updateMany).toHaveBeenCalledWith({
        where: { id: habitatId, userId },
        data: { activeProfileId: profileId },
      });
      expect(prisma.habitat.findFirst).toHaveBeenLastCalledWith({
        where: { id: habitatId, userId },
        select: HABITAT_SELECT,
      });
      expect(result.activeProfileId).toBe(profileId);
      expect(result.effectiveRanges).toEqual(resolveEffectiveRanges([vpd]));
    });

    it('clears the profile with null without looking up a profile', async () => {
      prisma.habitat.findFirst
        .mockResolvedValueOnce({ id: habitatId })
        .mockResolvedValueOnce(habitatWith(null));
      prisma.habitat.updateMany.mockResolvedValue({ count: 1 });

      const result = await service.setActiveProfile(habitatId, userId, null);

      expect(prisma.environmentProfile.findFirst).not.toHaveBeenCalled();
      expect(prisma.habitat.updateMany).toHaveBeenCalledWith({
        where: { id: habitatId, userId },
        data: { activeProfileId: null },
      });
      expect(result.effectiveRanges).toEqual(ALL_DEFAULT);
    });

    it('404s when the habitat is not the user’s, without updating', async () => {
      prisma.habitat.findFirst.mockResolvedValue(null);

      await expect(
        service.setActiveProfile(habitatId, userId, profileId),
      ).rejects.toThrow(new NotFoundException('Habitat not found'));
      expect(prisma.habitat.findFirst).toHaveBeenCalledWith({
        where: { id: habitatId, userId },
        select: { id: true },
      });
      expect(prisma.environmentProfile.findFirst).not.toHaveBeenCalled();
      expect(prisma.habitat.updateMany).not.toHaveBeenCalled();
    });

    it('404s when the profile belongs to another user or is deleted', async () => {
      // Both are excluded by the same where clause (userId + deletedAt: null).
      prisma.habitat.findFirst.mockResolvedValue({ id: habitatId });
      prisma.environmentProfile.findFirst.mockResolvedValue(null);

      await expect(
        service.setActiveProfile(habitatId, userId, profileId),
      ).rejects.toThrow(new NotFoundException('Environment profile not found'));
      expect(prisma.habitat.updateMany).not.toHaveBeenCalled();
    });
  });
});
