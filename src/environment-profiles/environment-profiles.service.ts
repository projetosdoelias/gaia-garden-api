import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEnvironmentProfileDto } from './dto/create-environment-profile.dto';
import { MetricRangeDto } from './dto/metric-range.dto';
import { UpdateEnvironmentProfileDto } from './dto/update-environment-profile.dto';
import { getDefaultRanges } from './environment-profile.defaults';

/** Range fields exposed in responses (no id / profileId). */
export const RANGE_SELECT = {
  metric: true,
  lowMin: true,
  idealMin: true,
  idealMax: true,
  highMax: true,
} satisfies Prisma.MetricRangeSelect;

export const RANGES_INCLUDE = {
  ranges: { select: RANGE_SELECT, orderBy: { metric: 'asc' } },
} satisfies Prisma.EnvironmentProfileInclude;

/**
 * Fields returned by the /environment-profiles routes. Explicit select so
 * internal columns (userId, deletedAt, and any future ones) never leak.
 */
export const PROFILE_SELECT = {
  id: true,
  name: true,
  description: true,
  createdAt: true,
  updatedAt: true,
  ...RANGES_INCLUDE,
} satisfies Prisma.EnvironmentProfileSelect;

type Db = Prisma.TransactionClient | PrismaService;

/**
 * Prisma turns `equals` + `mode: 'insensitive'` into ILIKE, so LIKE
 * metacharacters must be escaped to get an exact (case-insensitive) match.
 */
export const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&');

const toRangeData = (ranges: MetricRangeDto[]) =>
  ranges.map(({ metric, lowMin, idealMin, idealMax, highMax }) => ({
    metric,
    lowMin,
    idealMin,
    idealMax,
    highMax,
  }));

@Injectable()
export class EnvironmentProfilesService {
  constructor(private prisma: PrismaService) {}

  private async ensureNameAvailable(
    db: Db,
    userId: number,
    name: string,
    excludeId?: number,
  ) {
    const existing = await db.environmentProfile.findFirst({
      where: {
        userId,
        deletedAt: null,
        name: { equals: escapeLike(name), mode: 'insensitive' },
        ...(excludeId !== undefined && { id: { not: excludeId } }),
      },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        `An environment profile named "${name}" already exists`,
      );
    }
  }

  getDefaults() {
    return getDefaultRanges();
  }

  async create(userId: number, dto: CreateEnvironmentProfileDto) {
    await this.ensureNameAvailable(this.prisma, userId, dto.name);

    return this.prisma.environmentProfile.create({
      data: {
        name: dto.name,
        description: dto.description,
        user: { connect: { id: userId } },
        ranges: { create: toRangeData(dto.ranges) },
      },
      select: PROFILE_SELECT,
    });
  }

  async findAll(userId: number) {
    return this.prisma.environmentProfile.findMany({
      where: { userId, deletedAt: null },
      select: PROFILE_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: number, userId: number, db: Db = this.prisma) {
    const profile = await db.environmentProfile.findFirst({
      where: { id, userId, deletedAt: null },
      select: PROFILE_SELECT,
    });

    if (!profile) {
      throw new NotFoundException('Environment profile not found');
    }

    return profile;
  }

  /** If `ranges` is sent, it replaces all existing ranges atomically. */
  async update(id: number, userId: number, dto: UpdateEnvironmentProfileDto) {
    return this.prisma.$transaction(async (tx) => {
      // Always runs, even when only ranges change, so it both checks
      // ownership (404 before any 409) and bumps updatedAt. A later
      // throw rolls it back.
      const result = await tx.environmentProfile.updateMany({
        where: { id, userId, deletedAt: null },
        data: { name: dto.name, description: dto.description },
      });

      if (result.count === 0) {
        throw new NotFoundException('Environment profile not found');
      }

      if (dto.name !== undefined) {
        await this.ensureNameAvailable(tx, userId, dto.name, id);
      }

      if (dto.ranges) {
        await tx.metricRange.deleteMany({ where: { profileId: id } });
        await tx.metricRange.createMany({
          data: toRangeData(dto.ranges).map((r) => ({ ...r, profileId: id })),
        });
      }

      return this.findOne(id, userId, tx);
    });
  }

  /** Soft delete; habitats using the profile fall back to the defaults. */
  async remove(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.environmentProfile.updateMany({
        where: { id, userId, deletedAt: null },
        data: { deletedAt: new Date() },
      });

      if (result.count === 0) {
        throw new NotFoundException('Environment profile not found');
      }

      await tx.habitat.updateMany({
        where: { activeProfileId: id, userId },
        data: { activeProfileId: null },
      });

      return { deleted: true };
    });
  }
}
