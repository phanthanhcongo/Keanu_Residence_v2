import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { ReservationLockService } from './reservation-lock.service';
import { PrismaService } from '../../common/services/prisma.service';

const mockPrisma = {
  unit: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
  reservation: {
    findFirst: jest.fn(),
    update: jest.fn(),
  },
};

const mockRedis = {
  set: jest.fn(),
  get: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  ttl: jest.fn(),
  eval: jest.fn(),
};

describe('ReservationLockService', () => {
  let service: ReservationLockService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationLockService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: 'REDIS_CLIENT', useValue: mockRedis },
      ],
    }).compile();

    service = module.get<ReservationLockService>(ReservationLockService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ─── lockUnit ────────────────────────────────────────────────────────────────

  describe('lockUnit', () => {
    const unitId = 'unit-1';
    const userId = 'user-1';
    const reservationId = 'res-1';

    it('acquires lock when SET NX EX returns OK and returns lock info', async () => {
      mockRedis.set.mockResolvedValue('OK');

      const result = await service.lockUnit(unitId, userId, reservationId, 10);

      expect(mockRedis.set).toHaveBeenCalledWith(
        `lock:unit:${unitId}`,
        expect.any(String),
        'EX',
        600,
        'NX',
      );
      expect(result.userId).toBe(userId);
      expect(result.reservationId).toBe(reservationId);
      expect(result.lockedAt).toBeInstanceOf(Date);
      expect(result.expiresAt).toBeInstanceOf(Date);
      // expiresAt should be ~10 minutes after lockedAt
      expect(result.expiresAt.getTime() - result.lockedAt.getTime()).toBe(
        10 * 60 * 1000,
      );
    });

    it('throws ConflictException when SET returns null (unit already locked by another user)', async () => {
      mockRedis.set.mockResolvedValue(null);
      mockRedis.get.mockResolvedValue(
        JSON.stringify({
          userId: 'other-user',
          reservationId: 'res-other',
          lockedAt: new Date(),
          expiresAt: new Date(),
        }),
      );

      await expect(
        service.lockUnit(unitId, userId, reservationId),
      ).rejects.toBeInstanceOf(ConflictException);

      await expect(
        service.lockUnit(unitId, userId, reservationId),
      ).rejects.toMatchObject({
        response: { error: { code: 'UNIT_ALREADY_LOCKED' } },
      });
    });

    it('extends lock when SET returns null but existing lock belongs to same user', async () => {
      const originalLockedAt = new Date(Date.now() - 5 * 60 * 1000);
      mockRedis.set
        .mockResolvedValueOnce(null) // first SET NX fails
        .mockResolvedValueOnce('OK'); // second SET (extend) succeeds
      mockRedis.get.mockResolvedValue(
        JSON.stringify({
          userId,
          reservationId: 'res-original',
          lockedAt: originalLockedAt,
          expiresAt: new Date(),
        }),
      );

      const result = await service.lockUnit(unitId, userId, reservationId, 10);

      // Second set call should NOT use NX (plain extend)
      expect(mockRedis.set).toHaveBeenNthCalledWith(
        2,
        `lock:unit:${unitId}`,
        expect.any(String),
        'EX',
        600,
      );
      expect(result.userId).toBe(userId);
      // reservationId preserved from original lock
      expect(result.reservationId).toBe('res-original');
    });

    it('deletes corrupted lock data and throws', async () => {
      mockRedis.set.mockResolvedValue(null);
      mockRedis.get.mockResolvedValue('not-valid-json{{{');

      await expect(
        service.lockUnit(unitId, userId, reservationId),
      ).rejects.toBeInstanceOf(ConflictException);

      expect(mockRedis.del).toHaveBeenCalledWith(`lock:unit:${unitId}`);
    });

    it('throws when SET returns null and no existing lock in Redis', async () => {
      mockRedis.set.mockResolvedValue(null);
      mockRedis.get.mockResolvedValue(null);

      await expect(
        service.lockUnit(unitId, userId, reservationId),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  // ─── unlockUnit ──────────────────────────────────────────────────────────────

  describe('unlockUnit', () => {
    const unitId = 'unit-1';

    // Silence processLockQueue's redis.get for all unlock tests
    beforeEach(() => {
      mockRedis.get.mockResolvedValue(null);
    });

    describe('admin path', () => {
      it('force-deletes the lock key and sets LOCKED unit to AVAILABLE', async () => {
        mockPrisma.unit.findUnique.mockResolvedValue({ id: unitId, status: 'LOCKED' });
        mockPrisma.reservation.findFirst.mockResolvedValue(null);
        mockPrisma.unit.update.mockResolvedValue({ id: unitId, status: 'AVAILABLE' });

        const result = await service.unlockUnit(unitId, 'admin');

        expect(mockRedis.del).toHaveBeenCalledWith(`lock:unit:${unitId}`);
        expect(mockRedis.eval).not.toHaveBeenCalled();
        expect(mockPrisma.unit.update).toHaveBeenCalledWith({
          where: { id: unitId },
          data: { status: 'AVAILABLE' },
        });
        expect(result).toBe(true);
      });

      it('does not update unit when unit status is not LOCKED', async () => {
        mockPrisma.unit.findUnique.mockResolvedValue({ id: unitId, status: 'AVAILABLE' });
        await service.unlockUnit(unitId, 'admin');

        expect(mockPrisma.unit.update).not.toHaveBeenCalled();
      });
    });

    describe('owner path (Lua eval)', () => {
      it('returns true when eval returns 1 (lock deleted by owner)', async () => {
        mockRedis.eval.mockResolvedValue(1);
        mockPrisma.unit.findUnique.mockResolvedValue({ id: unitId, status: 'AVAILABLE' });

        const result = await service.unlockUnit(unitId, 'user-1');

        expect(mockRedis.eval).toHaveBeenCalledWith(
          expect.any(String),
          1,
          `lock:unit:${unitId}`,
          'user-1',
        );
        expect(result).toBe(true);
      });

      it('throws ConflictException when eval returns -1 (locked by another user)', async () => {
        mockRedis.eval.mockResolvedValue(-1);

        await expect(
          service.unlockUnit(unitId, 'user-1'),
        ).rejects.toBeInstanceOf(ConflictException);

        await expect(
          service.unlockUnit(unitId, 'user-1'),
        ).rejects.toMatchObject({
          response: { error: { code: 'UNIT_ALREADY_LOCKED' } },
        });
      });

      it('still checks DB and returns true when eval returns 0 (no lock in Redis)', async () => {
        mockRedis.eval.mockResolvedValue(0);
        mockPrisma.unit.findUnique.mockResolvedValue({ id: unitId, status: 'LOCKED' });
        mockPrisma.reservation.findFirst.mockResolvedValue(null);
        mockPrisma.unit.update.mockResolvedValue({ id: unitId, status: 'AVAILABLE' });

        const result = await service.unlockUnit(unitId, 'user-1');

        // DB consistency check still runs
        expect(mockPrisma.unit.findUnique).toHaveBeenCalledWith({ where: { id: unitId } });
        expect(mockPrisma.unit.update).toHaveBeenCalledWith({
          where: { id: unitId },
          data: { status: 'AVAILABLE' },
        });
        expect(result).toBe(true);
      });
    });

    describe('expired reservation handling', () => {
      it('marks expired PENDING reservation as EXPIRED before setting unit AVAILABLE', async () => {
        mockRedis.eval.mockResolvedValue(1);
        mockPrisma.unit.findUnique.mockResolvedValue({ id: unitId, status: 'LOCKED' });

        const expiredReservation = { id: 'res-expired', unitId, status: 'PENDING' };
        mockPrisma.reservation.findFirst.mockResolvedValue(expiredReservation);
        mockPrisma.reservation.update.mockResolvedValue({
          ...expiredReservation,
          status: 'EXPIRED',
        });
        mockPrisma.unit.update.mockResolvedValue({ id: unitId, status: 'AVAILABLE' });

        await service.unlockUnit(unitId, 'user-1');

        expect(mockPrisma.reservation.findFirst).toHaveBeenCalledWith({
          where: {
            unitId,
            status: 'PENDING',
            expiresAt: { lt: expect.any(Date) },
          },
        });
        expect(mockPrisma.reservation.update).toHaveBeenCalledWith({
          where: { id: 'res-expired' },
          data: { status: 'EXPIRED' },
        });
        // Unit update must come after reservation update
        expect(mockPrisma.unit.update).toHaveBeenCalledWith({
          where: { id: unitId },
          data: { status: 'AVAILABLE' },
        });
      });

      it('sets unit AVAILABLE even when no expired reservation exists', async () => {
        mockRedis.eval.mockResolvedValue(1);
        mockPrisma.unit.findUnique.mockResolvedValue({ id: unitId, status: 'LOCKED' });
        mockPrisma.reservation.findFirst.mockResolvedValue(null);
        mockPrisma.unit.update.mockResolvedValue({ id: unitId, status: 'AVAILABLE' });

        await service.unlockUnit(unitId, 'user-1');

        expect(mockPrisma.reservation.update).not.toHaveBeenCalled();
        expect(mockPrisma.unit.update).toHaveBeenCalledWith({
          where: { id: unitId },
          data: { status: 'AVAILABLE' },
        });
      });
    });
  });

  // ─── isUnitAvailable ─────────────────────────────────────────────────────────

  describe('isUnitAvailable', () => {
    it('returns true when Redis key does not exist (exists === 0)', async () => {
      mockRedis.exists.mockResolvedValue(0);

      const result = await service.isUnitAvailable('unit-1');

      expect(mockRedis.exists).toHaveBeenCalledWith('lock:unit:unit-1');
      expect(result).toBe(true);
    });

    it('returns false when Redis key exists (exists === 1)', async () => {
      mockRedis.exists.mockResolvedValue(1);
      const result = await service.isUnitAvailable('unit-1');

      expect(result).toBe(false);
    });
  });

  // ─── getUnitLock (getLockInfo) ────────────────────────────────────────────────

  describe('getUnitLock', () => {
    const unitId = 'unit-1';
    const lockKey = `lock:unit:${unitId}`;

    it('returns parsed lock object when key exists', async () => {
      const lockData = {
        userId: 'user-1',
        reservationId: 'res-1',
        lockedAt: new Date().toISOString(),
        expiresAt: new Date().toISOString(),
      };
      mockRedis.get.mockResolvedValue(JSON.stringify(lockData));

      const result = await service.getUnitLock(unitId);

      expect(mockRedis.get).toHaveBeenCalledWith(lockKey);
      expect(result).toMatchObject({
        userId: 'user-1',
        reservationId: 'res-1',
      });
    });

    it('returns null when key does not exist', async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await service.getUnitLock(unitId);

      expect(result).toBeNull();
    });

    it('deletes corrupted key and returns null', async () => {
      mockRedis.get.mockResolvedValue('{{invalid-json}}');

      const result = await service.getUnitLock(unitId);

      expect(mockRedis.del).toHaveBeenCalledWith(lockKey);
      expect(result).toBeNull();
    });
  });
});
