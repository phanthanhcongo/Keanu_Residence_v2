import { Test, TestingModule } from '@nestjs/testing';
import { Job } from 'bull';
import { ReservationExpiryProcessor } from './reservation-expiry.processor';
import { PrismaService } from '../../common/services/prisma.service';
import { ReservationLockService } from './reservation-lock.service';
import { ReservationsGateway } from './reservations.gateway';
import { EmailService } from '../notifications/email.service';
import { GHLContactService } from '../integrations/ghl/ghl-contact.service';
import { RedisStateService } from '../../common/services/redis-state.service';
import { RedisKeys } from '../../common/constants/redis-key.constants';

describe('ReservationExpiryProcessor', () => {
  let processor: ReservationExpiryProcessor;

  const mockPrisma = {
    reservation: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockLockService = {
    unlockUnit: jest.fn(),
  };

  const mockGateway = {
    emitReservationExpired: jest.fn(),
    emitUnitUnlocked: jest.fn(),
  };

  const mockEmailService = {
    sendPaymentReminderEmail: jest.fn(),
  };

  const mockGHLContactService = {
    upsertContactFromUser: jest.fn().mockResolvedValue(true),
  };

  const mockRedisState = {
    del: jest.fn(),
    delByPrefix: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationExpiryProcessor,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: ReservationLockService, useValue: mockLockService },
        { provide: ReservationsGateway, useValue: mockGateway },
        { provide: EmailService, useValue: mockEmailService },
        { provide: GHLContactService, useValue: mockGHLContactService },
        { provide: RedisStateService, useValue: mockRedisState },
      ],
    }).compile();

    processor = module.get<ReservationExpiryProcessor>(ReservationExpiryProcessor);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handleExpire', () => {
    it('should set status to EXPIRED, unlock unit, clear cache and emit socket events', async () => {
      const reservationId = 'res-1';
      const unitId = 'unit-1';
      const userId = 'user-1';

      const mockJob = {
        id: 'job-1',
        data: { reservationId },
      } as unknown as Job;

      mockPrisma.reservation.findUnique.mockResolvedValue({
        id: reservationId,
        status: 'PENDING',
        unitId,
        userId,
        user: { email: 'test@test.com' },
        unit: { unitNumber: '101' },
      });

      mockPrisma.reservation.update.mockResolvedValue({});
      mockLockService.unlockUnit.mockResolvedValue(true);

      await processor.handleExpire(mockJob);

      expect(mockPrisma.reservation.findUnique).toHaveBeenCalledWith({
        where: { id: reservationId },
        include: { user: true, unit: true },
      });
      expect(mockPrisma.reservation.update).toHaveBeenCalledWith({
        where: { id: reservationId },
        data: { status: 'EXPIRED' },
      });
      expect(mockLockService.unlockUnit).toHaveBeenCalledWith(unitId, userId);
      expect(mockRedisState.del).toHaveBeenCalledWith(RedisKeys.villaById(unitId));
      expect(mockRedisState.delByPrefix).toHaveBeenCalledWith(RedisKeys.villasListPrefix());
      expect(mockGateway.emitReservationExpired).toHaveBeenCalledWith(reservationId, unitId);
      expect(mockGateway.emitUnitUnlocked).toHaveBeenCalledWith(unitId);
    });
  });

  describe('handlePaymentReminder', () => {
    it('should send payment reminder email if reservation is PENDING', async () => {
      const reservationId = 'res-1';
      const unitNumber = '101';
      const depositAmount = 5000;
      const futureDate = new Date(Date.now() + 10 * 60 * 1000);

      const mockJob = {
        id: 'job-2',
        data: { reservationId, unitNumber, depositAmount },
      } as unknown as Job;

      mockPrisma.reservation.findUnique.mockResolvedValue({
        id: reservationId,
        status: 'PENDING',
        buyerEmail: 'buyer@test.com',
        buyerName: 'Buyer Name',
        expiresAt: futureDate,
      });

      await processor.handlePaymentReminder(mockJob);

      expect(mockPrisma.reservation.findUnique).toHaveBeenCalledWith({
        where: { id: reservationId },
        include: { user: true },
      });
      expect(mockEmailService.sendPaymentReminderEmail).toHaveBeenCalledWith(
        'buyer@test.com',
        'Buyer Name',
        unitNumber,
        depositAmount,
        expect.any(Number),
        reservationId,
      );
    });
  });
});
