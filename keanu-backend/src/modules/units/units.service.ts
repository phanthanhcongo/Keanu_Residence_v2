import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/services/prisma.service';
import { FilterUnitsDto } from './dto/filter-units.dto';
import { RedisStateService } from '../../common/services/redis-state.service';
import {
  RedisKeys,
  RedisTtl,
} from '../../common/constants/redis-key.constants';
import { createHash } from 'crypto';

@Injectable()
export class UnitsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redisState: RedisStateService,
  ) {}

  private buildListKey(filterDto?: FilterUnitsDto): string {
    const payload = JSON.stringify({
      unitType: filterDto?.unitType ?? null,
      status: filterDto?.status ?? [],
    });
    const hash = createHash('sha1').update(payload).digest('hex');
    return RedisKeys.villasList(hash);
  }

  async getVillas(filterDto?: FilterUnitsDto) {
    const cacheKey = this.buildListKey(filterDto);
    const cached = await this.redisState.getJson<any[]>(cacheKey);
    if (cached) return cached;

    const where: any = {
      isDeleted: false,
    };

    // Filter by unitType if provided
    if (filterDto?.unitType) {
      where.unitType = filterDto.unitType;
    }

    // Filter by status if provided
    if (filterDto?.status && filterDto.status.length > 0) {
      where.status = { in: filterDto.status };
    }

    // Always filter by primary project, ignoring any projectId parameter
    const primaryProject = await this.prisma.project.findFirst({
      where: { isPrimary: true, isDeleted: false },
      select: { id: true },
    });

    if (primaryProject) {
      where.projectId = primaryProject.id;
    }

    const villas = await this.prisma.unit.findMany({
      where,
      select: {
        id: true,
        unitNumber: true,
        unitType: true,
        size: true,
        bedrooms: true,
        bathrooms: true,
        price: true,
        launchPrice: true,
        status: true,
        shortlistCount: true,
        imageUrls: true,
        features: true,
        project: {
          select: {
            id: true,
            name: true,
            slug: true,
            location: true,
            heroImageUrl: true,
            status: true,
            reservationDuration: true,
            depositAmount: true,
            isPrimary: true,
          },
        },
      },
    });

    // Convert Prisma Decimal types to numbers for JSON serialization
    const mappedVillas = await Promise.all(
      villas.map(async (villa) => {
        let imageUrls: string[] = [];
        if (
          villa.imageUrls &&
          Array.isArray(villa.imageUrls) &&
          (villa.imageUrls as string[]).length > 0
        ) {
          imageUrls = villa.imageUrls as string[];
        }

        return {
          ...villa,
          imageUrls,
          size: Number(villa.size),
          bathrooms: Number(villa.bathrooms),
          price: Number(villa.price),
          launchPrice: villa.launchPrice ? Number(villa.launchPrice) : null,
          project: {
            ...villa.project,
            depositAmount: Number(villa.project.depositAmount),
          },
        };
      }),
    );

    await this.redisState.setJson(cacheKey, mappedVillas, RedisTtl.UNIT_READ);

    return mappedVillas;
  }

  async getVillaById(id: string) {
    const cacheKey = RedisKeys.villaById(id);
    const cached = await this.redisState.getJson<any>(cacheKey);
    if (cached) return cached;

    const villa = await this.prisma.unit.findUnique({
      where: { id, isDeleted: false },
      select: {
        id: true,
        unitNumber: true,
        unitType: true,
        size: true,
        bedrooms: true,
        bathrooms: true,
        price: true,
        launchPrice: true,
        status: true,
        shortlistCount: true,
        imageUrls: true,
        features: true,
        description: true,
        floorPlanUrl: true,
        project: {
          select: {
            id: true,
            name: true,
            slug: true,
            location: true,
            heroImageUrl: true,
            status: true,
            reservationDuration: true,
            depositAmount: true,
            isPrimary: true,
            launchDate: true,
            launchTime: true,
          },
        },
      },
    });

    if (!villa) {
      throw new NotFoundException('Villa not found');
    }

    let imageUrls: string[] = [];
    if (
      villa.imageUrls &&
      Array.isArray(villa.imageUrls) &&
      (villa.imageUrls as string[]).length > 0
    ) {
      imageUrls = villa.imageUrls as string[];
    }

    const result = {
      success: true,
      data: {
        ...villa,
        imageUrls,
        size: Number(villa.size),
        bathrooms: Number(villa.bathrooms),
        price: Number(villa.price),
        launchPrice: villa.launchPrice ? Number(villa.launchPrice) : null,
        project: {
          ...villa.project,
          depositAmount: Number(villa.project.depositAmount),
        },
      },
    };

    await this.redisState.setJson(cacheKey, result, RedisTtl.UNIT_READ);

    return result;
  }
}
