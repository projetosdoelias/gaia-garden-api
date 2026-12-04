import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveEffectiveRanges } from '../environment-profiles/environment-profile.defaults';
import { RANGES_INCLUDE } from '../environment-profiles/environment-profiles.service';
import { CreateHabitatDto } from './dto/create-habitat.dto';
import { UpdateHabitatDto } from './dto/update-habitat.dto';

/**
 * Fields returned by the habitat reads and PATCH :id/active-profile.
 * Explicit select so internal columns (userId, and any future ones) never
 * leak. The profile's deletedAt is read only to drop stale profiles below.
 */
export const HABITAT_SELECT = {
  id: true,
  title: true,
  description: true,
  activeProfileId: true,
  createdAt: true,
  updatedAt: true,
  activeProfile: {
    select: {
      id: true,
      name: true,
      description: true,
      deletedAt: true,
      ...RANGES_INCLUDE,
    },
  },
} satisfies Prisma.HabitatSelect;

type HabitatWithProfile = Prisma.HabitatGetPayload<{
  select: typeof HABITAT_SELECT;
}>;

/**
 * Adds effectiveRanges. A soft-deleted active profile (possible only if a
 * delete raced with an activation) is treated as no profile.
 */
const withEffectiveRanges = (habitat: HabitatWithProfile) => {
  const raw = habitat.activeProfile;
  const live = raw && raw.deletedAt === null ? raw : null;
  const activeProfile = live && {
    id: live.id,
    name: live.name,
    description: live.description,
    ranges: live.ranges,
  };
  return {
    ...habitat,
    activeProfileId: activeProfile ? habitat.activeProfileId : null,
    activeProfile,
    effectiveRanges: resolveEffectiveRanges(activeProfile?.ranges),
  };
};

@Injectable()
export class HabitatService {
  constructor(private prisma: PrismaService) {}

  async create(createHabitatDto: CreateHabitatDto & { userId: number }) {
    return this.prisma.habitat.create({
      data: {
        title: createHabitatDto.title,
        description: createHabitatDto.description,
        user: {
          connect: {
            id: createHabitatDto.userId,
          },
        },
      },
    });
  }

  async findAll(userId: number) {
    const habitats = await this.prisma.habitat.findMany({
      where: { userId },
      select: HABITAT_SELECT,
    });
    return habitats.map(withEffectiveRanges);
  }

  // Still returns null when not found (known gap, kept to avoid a
  // behavior change on this endpoint).
  async findOne(id: number, userId: number) {
    const habitat = await this.prisma.habitat.findFirst({
      where: { id, userId },
      select: HABITAT_SELECT,
    });
    return habitat ? withEffectiveRanges(habitat) : null;
  }

  async update(id: number, userId: number, updateHabitatDto: UpdateHabitatDto) {
    return this.prisma.habitat.updateMany({
      where: { id, userId },
      data: updateHabitatDto,
    });
  }

  /** Sets (or clears, with null) the habitat's active environment profile. */
  async setActiveProfile(id: number, userId: number, profileId: number | null) {
    const habitat = await this.prisma.habitat.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!habitat) {
      throw new NotFoundException('Habitat not found');
    }

    if (profileId !== null) {
      const profile = await this.prisma.environmentProfile.findFirst({
        where: { id: profileId, userId, deletedAt: null },
        select: { id: true },
      });
      if (!profile) {
        throw new NotFoundException('Environment profile not found');
      }
    }

    await this.prisma.habitat.updateMany({
      where: { id, userId },
      data: { activeProfileId: profileId },
    });

    const updated = await this.findOne(id, userId);
    if (!updated) {
      throw new NotFoundException('Habitat not found');
    }
    return updated;
  }

  async remove(id: number, userId: number) {
    return this.prisma.habitat.deleteMany({
      where: { id, userId },
    });
  }
}
