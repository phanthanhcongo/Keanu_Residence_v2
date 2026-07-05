import { Test } from '@nestjs/testing';
import { AdminService } from './admin.service';
import { PrismaService } from '../../common/services/prisma.service';
import { ActivityLogService } from '../../common/services/activity-log.service';
import { ProjectsService } from '../projects/projects.service';
import { ProjectGateway } from '../projects/project.gateway';
import { ReservationsGateway } from '../reservations/reservations.gateway';
import { UserManipulationService } from './user-manipulation.service';
import { RedisStateService } from '../../common/services/redis-state.service';

describe('AdminService presence', () => {
  const redisState = {
    getJson: jest.fn(),
    setJson: jest.fn(),
    del: jest.fn(),
    delMany: jest.fn(),
    scanJson: jest.fn(),
  };

  let service: AdminService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: {} },
        { provide: ActivityLogService, useValue: {} },
        { provide: RedisStateService, useValue: redisState },
        { provide: ProjectsService, useValue: {} },
        { provide: ProjectGateway, useValue: {} },
        { provide: ReservationsGateway, useValue: {} },
        { provide: UserManipulationService, useValue: { getCurrentDelta: jest.fn().mockResolvedValue(0) } },
      ],
    }).compile();

    service = moduleRef.get(AdminService);
  });

  it('marks user online by writing redis presence key', async () => {
    await AdminService.markUserOnline('user-1');

    expect(redisState.setJson).toHaveBeenCalledWith(
      'keanu:presence:user:user-1',
      expect.any(Object),
      600_000,
    );
  });

  it('counts only active presence keys', async () => {
    redisState.scanJson.mockResolvedValue([
      { userId: 'u1', lastActivity: new Date().toISOString() },
      { userId: 'u2', lastActivity: new Date().toISOString() },
    ]);

    await expect(service.getOnlineUserCount()).resolves.toBe(2);
  });
});
