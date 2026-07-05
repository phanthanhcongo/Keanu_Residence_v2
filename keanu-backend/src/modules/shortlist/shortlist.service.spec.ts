import { Test, TestingModule } from '@nestjs/testing';
import { ShortlistService } from './shortlist.service';
import { PrismaService } from '../../common/services/prisma.service';
import { ActivityLogService } from '../../common/services/activity-log.service';
import { RedisStateService } from '../../common/services/redis-state.service';
import { GHLContactService } from '../integrations/ghl/ghl-contact.service';
import { RedisKeys } from '../../common/constants/redis-key.constants';

describe('ShortlistService', () => {
  let service: ShortlistService;
  let prismaService: PrismaService;
  let redisStateService: RedisStateService;
  let activityLogService: ActivityLogService;
  let ghlContactService: GHLContactService;

  const mockPrismaService = {
    unit: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    shortlist: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    $transaction: jest.fn(async (cb) => cb(mockPrismaService)),
  };

  const mockActivityLogService = {
    createActivityLog: jest.fn().mockResolvedValue(undefined),
  };

  const mockRedisStateService = {
    del: jest.fn().mockResolvedValue(undefined),
    delMany: jest.fn().mockResolvedValue(undefined),
  };

  const mockGHLContactService = {
    upsertContactFromUser: jest.fn().mockResolvedValue(true),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShortlistService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ActivityLogService, useValue: mockActivityLogService },
        { provide: RedisStateService, useValue: mockRedisStateService },
        { provide: GHLContactService, useValue: mockGHLContactService },
      ],
    }).compile();

    service = module.get<ShortlistService>(ShortlistService);
    prismaService = module.get<PrismaService>(PrismaService);
    redisStateService = module.get<RedisStateService>(RedisStateService);
    activityLogService = module.get<ActivityLogService>(ActivityLogService);
    ghlContactService = module.get<GHLContactService>(GHLContactService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('addToShortlist', () => {
    const userId = 'user-1';
    const unitId = 'unit-1';
    const mockUnit = {
      id: unitId,
      unitNumber: 'A1',
      project: {
        id: 'project-1',
        name: 'Project 1',
      },
    };

    const mockShortlistItem = {
      id: 'shortlist-1',
      userId,
      unitId,
      unit: {
        id: unitId,
        unitNumber: 'A1',
        unitType: 'Villa',
        floor: 1,
        size: { toNumber: () => 100 },
        bedrooms: 2,
        bathrooms: { toNumber: () => 2 },
        price: { toNumber: () => 1000000 },
        launchPrice: { toNumber: () => 900000 },
        status: 'AVAILABLE',
        description: 'Desc',
        floorPlanUrl: 'url',
        imageUrls: [],
        features: [],
        project: {
          id: 'project-1',
          name: 'Project 1',
          slug: 'project-1',
          developer: 'Dev',
          location: 'Loc',
        },
      },
    };

    it('should add unit to shortlist successfully incl transaction/cache/GHL', async () => {
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(mockUnit);
      (mockPrismaService.shortlist.findUnique as jest.Mock).mockResolvedValue(null);
      (mockPrismaService.shortlist.create as jest.Mock).mockResolvedValue(mockShortlistItem);
      (mockPrismaService.unit.update as jest.Mock).mockResolvedValue({});
      
      const mockUser = {
        id: userId,
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        phoneNumber: '1234567890',
      };
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(mockUser);

      const result = await service.addToShortlist(userId, unitId);

      expect(result.id).toBe('shortlist-1');
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.shortlist.create).toHaveBeenCalledWith({
        data: { userId, unitId },
        include: expect.any(Object),
      });
      expect(mockPrismaService.unit.update).toHaveBeenCalledWith({
        where: { id: unitId },
        data: { shortlistCount: { increment: 1 } },
      });
      expect(mockActivityLogService.createActivityLog).toHaveBeenCalledWith({
        userId,
        action: 'SHORTLIST_ADD',
        entity: 'Unit',
        entityId: unitId,
        metadata: { unitNumber: 'A1' },
      });
      expect(mockRedisStateService.del).toHaveBeenCalledWith(RedisKeys.villaById(unitId));
      expect(mockGHLContactService.upsertContactFromUser).toHaveBeenCalledWith(
        userId,
        { email: 'test@example.com', firstName: 'John', lastName: 'Doe', phoneNumber: '1234567890' },
        'shortlist',
        { unitId: 'A1' }
      );
    });

    it('should throw error if unit is missing', async () => {
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.addToShortlist(userId, unitId)).rejects.toMatchObject({
        response: { error: { code: 'UNIT_NOT_AVAILABLE' } },
      });
    });

    it('should throw error if unit is already in shortlist (duplicate)', async () => {
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(mockUnit);
      (mockPrismaService.shortlist.findUnique as jest.Mock).mockResolvedValue({ id: 'existing' });

      await expect(service.addToShortlist(userId, unitId)).rejects.toMatchObject({
        response: { error: { code: 'VALIDATION_ERROR' } },
      });
    });
  });

  describe('removeFromShortlist', () => {
    const userId = 'user-1';
    const unitId = 'unit-1';

    it('should remove unit from shortlist successfully incl transaction/cache', async () => {
      (mockPrismaService.shortlist.findUnique as jest.Mock).mockResolvedValue({ id: 'existing' });
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue({ shortlistCount: 2 });
      (mockPrismaService.shortlist.delete as jest.Mock).mockResolvedValue({});
      (mockPrismaService.unit.update as jest.Mock).mockResolvedValue({});

      const result = await service.removeFromShortlist(userId, unitId);

      expect(result).toEqual({ message: 'Unit removed from shortlist successfully' });
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.shortlist.delete).toHaveBeenCalledWith({
        where: { userId_unitId: { userId, unitId } },
      });
      expect(mockPrismaService.unit.update).toHaveBeenCalledWith({
        where: { id: unitId },
        data: { shortlistCount: { decrement: 1 } },
      });
      expect(mockActivityLogService.createActivityLog).toHaveBeenCalledWith({
        userId,
        action: 'SHORTLIST_REMOVE',
        entity: 'Unit',
        entityId: unitId,
      });
      expect(mockRedisStateService.del).toHaveBeenCalledWith(RedisKeys.villaById(unitId));
    });

    it('should throw error if unit is not in shortlist', async () => {
      (mockPrismaService.shortlist.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.removeFromShortlist(userId, unitId)).rejects.toMatchObject({
        response: { error: { code: 'VALIDATION_ERROR' } },
      });
    });
  });

  describe('getShortlist', () => {
    const userId = 'user-1';

    it('should get shortlist and map decimal to number', async () => {
      const mockList = [
        {
          id: 'shortlist-1',
          unitId: 'unit-1',
          unit: {
            id: 'unit-1',
            unitNumber: 'A1',
            size: { toNumber: () => 150.5 },
            bathrooms: { toNumber: () => 2.5 },
            price: { toNumber: () => 1500000 },
            launchPrice: { toNumber: () => 1400000 },
            project: { id: 'project-1' },
          },
        },
        {
          id: 'shortlist-2',
          unitId: 'unit-2',
          unit: {
            id: 'unit-2',
            unitNumber: 'A2',
            size: { toNumber: () => 200 },
            bathrooms: { toNumber: () => 3 },
            price: { toNumber: () => 2000000 },
            launchPrice: null,
            project: { id: 'project-1' },
          },
        },
      ];

      (mockPrismaService.shortlist.findMany as jest.Mock).mockResolvedValue(mockList);

      const result = await service.getShortlist(userId);

      expect(result.total).toBe(2);
      expect(result.data).toHaveLength(2);
      expect(result.data[0].unit.size).toBe(150.5);
      expect(result.data[0].unit.bathrooms).toBe(2.5);
      expect(result.data[0].unit.price).toBe(1500000);
      expect(result.data[0].unit.launchPrice).toBe(1400000);
      expect(result.data[1].unit.launchPrice).toBeNull();
    });
  });

  describe('clearShortlist', () => {
    const userId = 'user-1';

    it('should handle empty shortlist', async () => {
      (mockPrismaService.shortlist.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.clearShortlist(userId);

      expect(result).toEqual({ message: 'Shortlist is already empty' });
      expect(mockPrismaService.shortlist.deleteMany).not.toHaveBeenCalled();
    });

    it('should clear non-empty shortlist incl delMany cache', async () => {
      (mockPrismaService.shortlist.findMany as jest.Mock).mockResolvedValue([
        { unitId: 'unit-1' },
        { unitId: 'unit-2' },
      ]);
      (mockPrismaService.unit.findUnique as jest.Mock)
        .mockResolvedValueOnce({ shortlistCount: 2 })
        .mockResolvedValueOnce({ shortlistCount: 1 });

      const result = await service.clearShortlist(userId);

      expect(result).toEqual({ message: 'Shortlist cleared successfully' });
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.shortlist.deleteMany).toHaveBeenCalledWith({
        where: { userId },
      });
      expect(mockPrismaService.unit.update).toHaveBeenCalledTimes(2);
      expect(mockRedisStateService.delMany).toHaveBeenCalledWith([
        RedisKeys.villaById('unit-1'),
        RedisKeys.villaById('unit-2'),
      ]);
    });
  });

  describe('isInShortlist', () => {
    const userId = 'user-1';
    const unitId = 'unit-1';

    it('should return true if in shortlist', async () => {
      (mockPrismaService.shortlist.findUnique as jest.Mock).mockResolvedValue({ id: 'exists' });
      const result = await service.isInShortlist(userId, unitId);
      expect(result).toBe(true);
    });

    it('should return false if not in shortlist', async () => {
      (mockPrismaService.shortlist.findUnique as jest.Mock).mockResolvedValue(null);
      const result = await service.isInShortlist(userId, unitId);
      expect(result).toBe(false);
    });
  });

  describe('getUsersWhoShortlistedUnit', () => {
    const unitId = 'unit-1';

    it('should filter users without email and format fallback names', async () => {
      const mockList = [
        {
          user: { id: 'u1', email: 'u1@test.com', firstName: 'John', lastName: 'Doe' },
          unit: { unitNumber: 'A1', unitType: 'Villa', project: { name: 'P1' } },
        },
        {
          user: { id: 'u2', email: null, firstName: 'No', lastName: 'Email' },
          unit: { unitNumber: 'A1', unitType: 'Villa', project: { name: 'P1' } },
        },
        {
          user: { id: 'u3', email: 'u3@test.com', firstName: null, lastName: null },
          unit: { unitNumber: 'A1', unitType: 'Villa', project: { name: 'P1' } },
        },
      ];

      (mockPrismaService.shortlist.findMany as jest.Mock).mockResolvedValue(mockList);

      const result = await service.getUsersWhoShortlistedUnit(unitId);

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        userId: 'u1',
        userEmail: 'u1@test.com',
        userName: 'John Doe',
        unitNumber: 'A1',
        unitType: 'Villa',
        projectName: 'P1',
      });
      expect(result[1]).toEqual({
        userId: 'u3',
        userEmail: 'u3@test.com',
        userName: 'Valued Client',
        unitNumber: 'A1',
        unitType: 'Villa',
        projectName: 'P1',
      });
    });
  });
});
