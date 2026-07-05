import { Test } from '@nestjs/testing';
import { ProjectsService } from './projects.service';
import { PrismaService } from '../../common/services/prisma.service';
import { RedisStateService } from '../../common/services/redis-state.service';

describe('ProjectsService cache', () => {
  const prisma = {
    project: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const launchQueue = { getJob: jest.fn(), add: jest.fn() };
  const redisState = {
    getJson: jest.fn(),
    setJson: jest.fn(),
    del: jest.fn(),
    delMany: jest.fn(),
  };

  let service: ProjectsService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: PrismaService, useValue: prisma },
        { provide: 'BullQueue_project-launch', useValue: launchQueue },
        { provide: RedisStateService, useValue: redisState },
      ],
    }).compile();

    service = moduleRef.get(ProjectsService);
  });

  it('returns cached project by slug without hitting prisma', async () => {
    redisState.getJson.mockResolvedValue({
      id: 'p1',
      slug: 'keanu',
      depositAmount: 10000,
    });

    const result = await service.getProjectBySlug('keanu');

    expect(result.slug).toBe('keanu');
    expect(prisma.project.findUnique).not.toHaveBeenCalled();
  });

  it('loads project from prisma and caches it on miss', async () => {
    redisState.getJson.mockResolvedValue(null);
    prisma.project.findUnique.mockResolvedValue({
      id: 'p2',
      slug: 'keramas',
      depositAmount: { toNumber: () => 15000 },
    });

    const result = await service.getProjectBySlug('keramas');

    expect(result.depositAmount).toBe(15000);
    expect(redisState.setJson).toHaveBeenCalledWith(
      'keanu:project:slug:keramas',
      expect.objectContaining({ id: 'p2', slug: 'keramas' }),
      60_000,
    );
  });
  describe('getAllProjects (getProjects)', () => {
    it('returns cached projects on hit', async () => {
      const cached = [{ id: 'p1', depositAmount: 10 }];
      redisState.getJson.mockResolvedValue(cached);

      const result = await service.getAllProjects();

      expect(result).toEqual(cached);
      expect(prisma.project.findMany).not.toHaveBeenCalled();
    });

    it('loads from prisma, maps Decimal to number, and caches on miss', async () => {
      redisState.getJson.mockResolvedValue(null);
      prisma.project.findMany.mockResolvedValue([
        { id: 'p1', depositAmount: { toNumber: () => 100 } },
      ]);

      const result = await service.getAllProjects();

      expect(result[0].depositAmount).toBe(100);
      expect(redisState.setJson).toHaveBeenCalledWith(
        'keanu:project:list:all',
        expect.any(Array),
        60_000,
      );
    });
  });

  describe('getCountdown', () => {
    it('returns cached countdown and recomputes isLive', async () => {
      redisState.getJson.mockResolvedValue({
        launchDate: '2025-01-01',
        launchTime: '12:00',
        timezone: 'UTC',
        status: 'UPCOMING',
      });

      const result = await service.getCountdown('slug');

      expect(result.countdown).toBeDefined();
      expect(result.isLive).toBeDefined();
      expect(prisma.project.findUnique).not.toHaveBeenCalled();
    });

    it('loads from db, computes targetDate, and handles miss', async () => {
      redisState.getJson.mockResolvedValue(null);
      prisma.project.findUnique.mockResolvedValue({
        id: 'p1',
        name: 'Proj',
        slug: 'slug',
        launchDate: new Date('2050-01-01'),
        launchTime: '00:00',
        timezone: 'UTC',
        status: 'UPCOMING',
        depositAmount: { toNumber: () => 0 },
      });

      const result = await service.getCountdown('slug');

      expect(result.countdown.days).toBeGreaterThan(0);
      expect(result.isLive).toBe(false);
      expect(redisState.setJson).toHaveBeenCalled();
    });

    it('handles null launchDate safely', async () => {
      redisState.getJson.mockResolvedValue(null);
      prisma.project.findUnique.mockResolvedValue({
        id: 'p1',
        name: 'Proj',
        slug: 'slug',
        launchDate: null,
        launchTime: null,
        timezone: 'UTC',
        status: 'UPCOMING',
        depositAmount: { toNumber: () => 0 },
      });

      const result = await service.getCountdown('slug');

      expect(result.countdown.totalMs).toBe(0);
    });
  });

  describe('updateProjectStatusToLive (syncProjectStatuses)', () => {
    it('handles upcoming to live state transitions and clears cache', async () => {
      prisma.project.findMany.mockResolvedValue([
        {
          id: 'p1',
          slug: 'slug1',
          launchDate: new Date('2000-01-01'),
          launchTime: '00:00',
          timezone: 'UTC',
          status: 'UPCOMING',
        },
        {
          id: 'p2',
          slug: 'slug2',
          launchDate: new Date('2050-01-01'),
          launchTime: '00:00',
          timezone: 'UTC',
          status: 'UPCOMING',
        },
      ]);

      await service.updateProjectStatusToLive();

      expect(prisma.project.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { status: 'LIVE' },
      });
      expect(prisma.project.update).not.toHaveBeenCalledWith({
        where: { id: 'p2' },
        data: expect.anything(),
      });
      expect(redisState.delMany).toHaveBeenCalled();
    });
  });
});
