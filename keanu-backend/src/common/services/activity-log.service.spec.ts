import { Test, TestingModule } from '@nestjs/testing';
import { ActivityLogService } from './activity-log.service';
import { PrismaService } from './prisma.service';

jest.mock('../../modules/admin/admin.service', () => ({
  AdminService: {
    updateUserActivity: jest.fn(),
  },
}));

describe('ActivityLogService', () => {
  let service: ActivityLogService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
    activityLog: {
      create: jest.fn(),
      findMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityLogService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<ActivityLogService>(ActivityLogService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createActivityLog', () => {
    it('should create a log with Anonymous userInfo for system anonymous user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        firstName: null,
        lastName: null,
        email: 'system@anonymous.visits',
        phoneNumber: null,
      });
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-1' });

      const result = await service.createActivityLog({
        userId: 'user-1',
        action: 'PAGE_VIEW',
        entity: 'Page',
      });

      expect(result).toEqual({ id: 'log-1' });
      expect(mockPrismaService.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 'user-1',
          action: 'PAGE_VIEW',
          entity: 'Page',
          metadata: expect.objectContaining({
            userInfo: {
              name: 'Anonymous',
              email: 'Anonymous',
              phone: 'Anonymous',
              isAnonymous: true,
            },
          }),
        }),
      });
    });

    it('should create a log with full userInfo for a regular user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@test.com',
        phoneNumber: '1234567890',
      });
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-2' });

      const result = await service.createActivityLog({
        userId: 'user-2',
        action: 'SEARCH',
        entity: 'Search',
        metadata: { query: 'villa' },
      });

      expect(result).toEqual({ id: 'log-2' });
      expect(mockPrismaService.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            query: 'villa',
            userInfo: {
              name: 'John Doe',
              email: 'john@test.com',
              phone: '1234567890',
              isAnonymous: false,
            },
          }),
        }),
      });
    });

    it('should use Unknown userInfo when user is not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-3' });

      await service.createActivityLog({
        userId: 'user-missing',
        action: 'UNIT_VIEW',
        entity: 'Unit',
      });

      expect(mockPrismaService.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            userInfo: {
              name: 'Unknown',
              email: 'Unknown',
              phone: 'Unknown',
              isAnonymous: true,
            },
          }),
        }),
      });
    });

    it('should pass through optional fields (entityId, ipAddress, userAgent)', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-4' });

      await service.createActivityLog({
        userId: 'user-4',
        action: 'UNIT_VIEW',
        entity: 'Unit',
        entityId: 'unit-99',
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0',
      });

      expect(mockPrismaService.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          entityId: 'unit-99',
          ipAddress: '127.0.0.1',
          userAgent: 'Mozilla/5.0',
        }),
      });
    });

    it('should call AdminService.updateUserActivity for user interaction actions', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-5' });

      const { AdminService } = require('../../modules/admin/admin.service');

      await service.createActivityLog({
        userId: 'user-5',
        action: 'SHORTLIST_ADD',
        entity: 'Unit',
      });

      expect(AdminService.updateUserActivity).toHaveBeenCalledWith('user-5');
    });

    it('should NOT call AdminService.updateUserActivity for non-interaction actions', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-6' });

      const { AdminService } = require('../../modules/admin/admin.service');

      await service.createActivityLog({
        userId: 'user-6',
        action: 'ADMIN_ACTION',
        entity: 'Admin',
      });

      expect(AdminService.updateUserActivity).not.toHaveBeenCalled();
    });

    it('should return null and log error when prisma.activityLog.create throws', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      mockPrismaService.activityLog.create.mockRejectedValue(new Error('DB down'));
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

      const result = await service.createActivityLog({
        userId: 'user-7',
        action: 'PAGE_VIEW',
        entity: 'Page',
      });

      expect(result).toBeNull();
      expect(spy).toHaveBeenCalledWith('Failed to create activity log:', expect.any(Error));
      spy.mockRestore();
    });

    it('should handle user with missing firstName/lastName gracefully', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        firstName: null,
        lastName: null,
        email: 'noname@test.com',
        phoneNumber: null,
      });
      mockPrismaService.activityLog.create.mockResolvedValue({ id: 'log-8' });

      await service.createActivityLog({
        userId: 'user-8',
        action: 'PAGE_VIEW',
        entity: 'Page',
      });

      expect(mockPrismaService.activityLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            userInfo: expect.objectContaining({
              name: 'N/A',
              email: 'noname@test.com',
              phone: 'N/A',
              isAnonymous: false,
            }),
          }),
        }),
      });
    });
  });

  describe('getRecentActivities', () => {
    it('should return activities ordered by createdAt desc with default limit 10', async () => {
      const mockActivities = [{ id: 'a1' }, { id: 'a2' }];
      mockPrismaService.activityLog.findMany.mockResolvedValue(mockActivities);

      const result = await service.getRecentActivities();

      expect(result).toEqual(mockActivities);
      expect(mockPrismaService.activityLog.findMany).toHaveBeenCalledWith({
        take: 10,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should respect a custom limit', async () => {
      mockPrismaService.activityLog.findMany.mockResolvedValue([]);

      await service.getRecentActivities(5);

      expect(mockPrismaService.activityLog.findMany).toHaveBeenCalledWith({
        take: 5,
        orderBy: { createdAt: 'desc' },
      });
    });

    it('should return empty array and log error when prisma throws', async () => {
      mockPrismaService.activityLog.findMany.mockRejectedValue(new Error('DB down'));
      const spy = jest.spyOn(console, 'error').mockImplementation(() => {});

      const result = await service.getRecentActivities();

      expect(result).toEqual([]);
      expect(spy).toHaveBeenCalledWith('Failed to get recent activities:', expect.any(Error));
      spy.mockRestore();
    });
  });
});