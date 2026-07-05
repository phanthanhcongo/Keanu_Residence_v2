import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UnitsService } from './units.service';
import { PrismaService } from '../../common/services/prisma.service';
import { RedisStateService } from '../../common/services/redis-state.service';

describe('UnitsService cache', () => {
  const prisma = {
    project: { findFirst: jest.fn() },
    unit: { findMany: jest.fn(), findUnique: jest.fn() },
  };

  const redisState = {
    getJson: jest.fn(),
    setJson: jest.fn(),
    del: jest.fn(),
    delMany: jest.fn(),
  };

  let service: UnitsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UnitsService,
        { provide: PrismaService, useValue: prisma },
        { provide: RedisStateService, useValue: redisState },
      ],
    }).compile();

    service = moduleRef.get(UnitsService);
  });

  describe('getVillas', () => {
    it('returns cached list', async () => {
      redisState.getJson.mockResolvedValue([{ id: 'v1' }]);

      const result = await service.getVillas();

      expect(result).toEqual([{ id: 'v1' }]);
      expect(prisma.project.findFirst).not.toHaveBeenCalled();
      expect(prisma.unit.findMany).not.toHaveBeenCalled();
    });

    it('queries prisma on cache miss, filters, maps decimals, and caches', async () => {
      redisState.getJson.mockResolvedValue(null);
      prisma.project.findFirst.mockResolvedValue({ id: 'p1' });
      prisma.unit.findMany.mockResolvedValue([
        {
          id: 'v1',
          unitNumber: '01',
          unitType: 'VILLA',
          size: '150.5',
          bedrooms: 3,
          bathrooms: '3.5',
          price: '500000',
          launchPrice: '450000',
          status: 'AVAILABLE',
          shortlistCount: 2,
          imageUrls: ['villa.jpg'],
          features: ['pool'],
          project: {
            id: 'p1',
            name: 'Keanu',
            slug: 'keanu',
            location: 'Bali',
            heroImageUrl: 'hero.jpg',
            status: 'LIVE',
            reservationDuration: 10,
            depositAmount: '20000',
            isPrimary: true,
          },
        },
      ]);

      const result = await service.getVillas({
        unitType: 'VILLA',
        status: ['AVAILABLE'] as any,
      });

      expect(prisma.project.findFirst).toHaveBeenCalledWith({
        where: { isPrimary: true, isDeleted: false },
        select: { id: true },
      });
      expect(prisma.unit.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isDeleted: false,
            unitType: 'VILLA',
            status: { in: ['AVAILABLE'] },
            projectId: 'p1',
          },
        }),
      );
      expect(result[0]).toMatchObject({
        size: 150.5,
        bathrooms: 3.5,
        price: 500000,
        launchPrice: 450000,
        project: { depositAmount: 20000 },
      });
      expect(redisState.setJson).toHaveBeenCalledWith(
        expect.stringContaining('keanu:unit:list:'),
        result,
        60_000,
      );
    });
  });

  it('returns cached villa by id before querying prisma', async () => {
    redisState.getJson.mockResolvedValue({ success: true, data: { id: 'u1' } });

    const result = await service.getVillaById('u1');

    expect(result).toEqual({ success: true, data: { id: 'u1' } });
    expect(prisma.unit.findUnique).not.toHaveBeenCalled();
  });

  it('loads villa from prisma and caches it on miss', async () => {
    redisState.getJson.mockResolvedValue(null);
    prisma.unit.findUnique.mockResolvedValue({
      id: 'u2',
      unitNumber: '02',
      unitType: 'VILLA',
      size: '100',
      bedrooms: 2,
      bathrooms: '2',
      price: '300000',
      launchPrice: '250000',
      status: 'AVAILABLE',
      shortlistCount: 1,
      imageUrls: ['a.jpg'],
      features: ['pool'],
      description: 'desc',
      floorPlanUrl: 'plan.pdf',
      project: {
        id: 'p1',
        name: 'Keanu',
        slug: 'keanu',
        location: 'Bali',
        heroImageUrl: 'hero.jpg',
        status: 'LIVE',
        reservationDuration: 10,
        depositAmount: '10000',
        isPrimary: true,
        launchDate: new Date('2026-05-28T00:00:00.000Z'),
        launchTime: '12:00',
      },
    });

    const result = await service.getVillaById('u2');

    expect(result.data.id).toBe('u2');
    expect(result).toMatchObject({
      success: true,
      data: {
        size: 100,
        bathrooms: 2,
        price: 300000,
        launchPrice: 250000,
        project: { depositAmount: 10000 },
      },
    });
    expect(redisState.setJson).toHaveBeenCalledWith(
      'keanu:unit:u2',
      expect.objectContaining({ success: true }),
      60_000,
    );
  });

  it('throws NotFoundException if villa not in db on cache miss', async () => {
    redisState.getJson.mockResolvedValue(null);
    prisma.unit.findUnique.mockResolvedValue(null);

    await expect(service.getVillaById('uX')).rejects.toThrow(NotFoundException);
    expect(redisState.setJson).not.toHaveBeenCalled();
  });
});
