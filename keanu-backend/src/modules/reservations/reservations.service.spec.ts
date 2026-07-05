import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bull';
import { ReservationsService } from './reservations.service';
import { PrismaService } from '../../common/services/prisma.service';
import { ReservationLockService } from './reservation-lock.service';
import { PaymentsService } from '../payments/payments.service';
import { GHLContactService } from '../integrations/ghl/ghl-contact.service';
import { EmailService } from '../notifications/email.service';
import { ReservationsGateway } from './reservations.gateway';
import { ShortlistService } from '../shortlist/shortlist.service';
import { ActivityLogService } from '../../common/services/activity-log.service';
import { RedisStateService } from '../../common/services/redis-state.service';
import { RedisKeys } from '../../common/constants/redis-key.constants';
import { CreateReservationDto } from './dto/create-reservation.dto';

describe('ReservationsService', () => {
  let service: ReservationsService;
  let prismaService: PrismaService;
  let lockService: ReservationLockService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
    unit: {
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    reservation: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockReservationLockService = {
    lockUnit: jest.fn(),
    unlockUnit: jest.fn(),
    isUnitAvailable: jest.fn(),
  };

  const mockPaymentsService = {
    createPaymentIntent: jest.fn(),
  };

  const mockGHLContactService = {
    upsertContactFromUser: jest.fn().mockResolvedValue(true),
  };

  const mockEmailService = {
    sendReservationFormStartedEmail: jest.fn().mockResolvedValue(true),
    sendBookingConfirmationEmail: jest.fn().mockResolvedValue(true),
    sendDepositReceivedEmail: jest.fn().mockResolvedValue(true),
    sendShortlistDepositNotificationEmail: jest.fn().mockResolvedValue(true),
  };

  const mockReservationsGateway = {
    emitUnitLocked: jest.fn(),
    emitReservationCancelled: jest.fn(),
    emitUnitUnlocked: jest.fn(),
    emitReservationUpdated: jest.fn(),
    emitReservationExpired: jest.fn(),
    emitUnitReserved: jest.fn(),
  };

  const mockShortlistService = {
    getUsersWhoShortlistedUnit: jest.fn().mockResolvedValue([]),
  };

  const mockExpiryQueue = {
    add: jest.fn().mockResolvedValue(undefined),
    removeJobs: jest.fn().mockResolvedValue(undefined),
  };

  const mockActivityLogService = {
    createActivityLog: jest.fn().mockResolvedValue(undefined),
  };

  const mockRedisStateService = {
    del: jest.fn().mockResolvedValue(undefined),
    delByPrefix: jest.fn().mockResolvedValue(undefined),
    delMany: jest.fn().mockResolvedValue(undefined),
    getJson: jest.fn().mockResolvedValue(null),
    setJson: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: ReservationLockService,
          useValue: mockReservationLockService,
        },
        {
          provide: PaymentsService,
          useValue: mockPaymentsService,
        },
        {
          provide: GHLContactService,
          useValue: mockGHLContactService,
        },
        {
          provide: EmailService,
          useValue: mockEmailService,
        },
        {
          provide: ReservationsGateway,
          useValue: mockReservationsGateway,
        },
        {
          provide: ShortlistService,
          useValue: mockShortlistService,
        },
        {
          provide: getQueueToken('reservation-expiry'),
          useValue: mockExpiryQueue,
        },
        {
          provide: ActivityLogService,
          useValue: mockActivityLogService,
        },
        {
          provide: RedisStateService,
          useValue: mockRedisStateService,
        },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
    prismaService = module.get<PrismaService>(PrismaService);
    lockService = module.get<ReservationLockService>(ReservationLockService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createReservation', () => {
    const userId = 'user-123';
    const unitId = 'unit-123';
    const dto: CreateReservationDto = { unitId } as CreateReservationDto;

    const mockUser = {
      id: userId,
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phoneNumber: '+1234567890',
    };

    const mockUnit = {
      id: unitId,
      projectId: 'project-123',
      status: 'AVAILABLE',
      unitNumber: 'A1',
      unitType: 'Villa',
      price: 100000,
      project: { id: 'project-123', depositAmount: 10000 },
    };

    it('should successfully create a reservation', async () => {
      // Mocks
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(
        mockUser,
      );
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(
        mockUnit,
      );
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue(
        null,
      ); // No existing pending reservation
      // Atomic lock: AVAILABLE -> LOCKED succeeds (count = 1)
      (mockPrismaService.unit.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });

      const createdReservation = {
        id: 'res-123',
        userId,
        unitId,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 600000),
        depositAmount: 10000,
        unit: mockUnit,
        user: mockUser,
      };
      (mockPrismaService.reservation.create as jest.Mock).mockResolvedValue(
        createdReservation,
      );

      // Execute
      const result = await service.createReservation(userId, dto);

      // Verify
      expect(result.success).toBe(true);
      // Lock is acquired atomically (only flips a still-AVAILABLE unit)
      expect(prismaService.unit.updateMany).toHaveBeenCalledWith({
        where: { id: unitId, status: 'AVAILABLE' },
        data: { status: 'LOCKED' },
      });
      // Caches invalidated so frontend stops showing AVAILABLE
      expect(mockRedisStateService.del).toHaveBeenCalledWith(
        RedisKeys.villaById(unitId),
      );
      expect(mockRedisStateService.delByPrefix).toHaveBeenCalledWith(
        RedisKeys.villasListPrefix(),
      );
      expect(lockService.lockUnit).toHaveBeenCalled();
      expect(prismaService.reservation.create).toHaveBeenCalled();
      expect(mockReservationsGateway.emitUnitLocked).toHaveBeenCalledWith(
        unitId,
        'res-123',
      );
    });

    it('should throw error if user not found', async () => {
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.createReservation(userId, dto),
      ).rejects.toMatchObject({
        response: { error: { code: 'USER_NOT_FOUND' } },
      });
    });

    it('should throw error if user profile is incomplete', async () => {
      const incompleteUser = { ...mockUser, email: null };
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(
        incompleteUser,
      );

      await expect(
        service.createReservation(userId, dto),
      ).rejects.toMatchObject({
        response: { error: { code: 'PROFILE_INCOMPLETE' } },
      });
    });

    it('should throw error if unit no longer available (atomic lock loses race)', async () => {
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(
        mockUser,
      );
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(
        mockUnit,
      );
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue(
        null,
      );
      // Another request grabbed the unit first -> count = 0
      (mockPrismaService.unit.updateMany as jest.Mock).mockResolvedValue({
        count: 0,
      });

      await expect(
        service.createReservation(userId, dto),
      ).rejects.toMatchObject({
        response: { error: { code: 'UNIT_NOT_AVAILABLE' } },
      });

      expect(lockService.lockUnit).not.toHaveBeenCalled();
    });

    it('should throw error if user already has a pending reservation', async () => {
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(
        mockUser,
      );
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(
        mockUnit,
      );
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue({
        id: 'existing-res',
      });

      await expect(
        service.createReservation(userId, dto),
      ).rejects.toMatchObject({
        response: { error: { code: 'PENDING_RESERVATION_EXISTS' } },
      });

      // Must not attempt to lock when a pending reservation already exists
      expect(prismaService.unit.updateMany).not.toHaveBeenCalled();
    });

    it('should unlock unit if reservation creation fails', async () => {
      (mockPrismaService.user.findUnique as jest.Mock).mockResolvedValue(
        mockUser,
      );
      (mockPrismaService.unit.findUnique as jest.Mock).mockResolvedValue(
        mockUnit,
      );
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue(
        null,
      );
      (mockPrismaService.unit.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });

      // Force error during creation
      (mockPrismaService.reservation.create as jest.Mock).mockRejectedValue(
        new Error('DB Error'),
      );

      await expect(service.createReservation(userId, dto)).rejects.toThrow(
        'DB Error',
      );

      expect(lockService.unlockUnit).toHaveBeenCalledWith(unitId, userId);
    });
  });

  describe('cancelReservation', () => {
    const userId = 'user-123';
    const reservationId = 'res-123';

    const mockReservation = {
      id: reservationId,
      userId,
      unitId: 'unit-123',
      status: 'PENDING',
      unit: { id: 'unit-123' },
      user: { id: userId },
    };

    it('should successfully cancel a reservation', async () => {
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue(
        mockReservation,
      );
      (mockPrismaService.reservation.update as jest.Mock).mockResolvedValue({
        ...mockReservation,
        status: 'CANCELLED',
      });

      const result = await service.cancelReservation(reservationId, userId);

      expect(result).toBeDefined();
      expect(prismaService.reservation.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: reservationId } }),
      );
      expect(lockService.unlockUnit).toHaveBeenCalledWith('unit-123', userId);
      expect(prismaService.unit.update).toHaveBeenCalledWith({
        where: { id: 'unit-123' },
        data: { status: 'AVAILABLE' },
      });
    });

    it('should invalidate villa caches and emit socket events on cancel', async () => {
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue(
        mockReservation,
      );
      (mockPrismaService.reservation.update as jest.Mock).mockResolvedValue({
        ...mockReservation,
        status: 'CANCELLED',
      });

      await service.cancelReservation(reservationId, userId);

      // Detail cache for the unit cleared + hashed list cache flushed by prefix
      expect(mockRedisStateService.del).toHaveBeenCalledWith(
        RedisKeys.villaById('unit-123'),
      );
      expect(mockRedisStateService.delByPrefix).toHaveBeenCalledWith(
        RedisKeys.villasListPrefix(),
      );

      // Realtime listeners on the grid/detail get notified
      expect(
        mockReservationsGateway.emitReservationCancelled,
      ).toHaveBeenCalledWith(reservationId, 'unit-123');
      expect(mockReservationsGateway.emitUnitUnlocked).toHaveBeenCalledWith(
        'unit-123',
      );
    });

    it('should reject cancelling a reservation that is not PENDING', async () => {
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue({
        ...mockReservation,
        status: 'CONFIRMED',
      });

      await expect(
        service.cancelReservation(reservationId, userId),
      ).rejects.toMatchObject({
        response: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Only pending reservations can be cancelled',
          },
        },
      });

      expect(prismaService.unit.update).not.toHaveBeenCalled();
      expect(lockService.unlockUnit).not.toHaveBeenCalled();
    });

    it('should throw error if reservation not found', async () => {
      (mockPrismaService.reservation.findFirst as jest.Mock).mockResolvedValue(
        null,
      );

      await expect(
        service.cancelReservation(reservationId, userId),
      ).rejects.toMatchObject({
        response: {
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Reservation not found',
          },
        },
      });
    });
  });

  describe('confirmPayment', () => {
    const userId = 'user-123';
    const reservationId = 'res-123';
    const paymentIntentId = 'pi_123';

    const pendingReservation = {
      id: reservationId,
      userId,
      unitId: 'unit-123',
      status: 'PENDING',
      paymentStatus: 'PENDING',
      paymentIntentId,
      depositAmount: 10000,
      confirmedAt: null,
      buyerEmail: 'john@example.com',
      buyerName: 'John Doe',
      buyerPhone: '+1234567890',
      expiresAt: new Date(Date.now() + 600000),
      unit: {
        id: 'unit-123',
        unitNumber: 'A1',
        unitType: 'Villa',
        project: { id: 'project-123', name: 'Keanu', location: 'Bali' },
      },
      user: { id: userId, email: 'john@example.com', firstName: 'John' },
    };

    const confirmedReservation = {
      ...pendingReservation,
      status: 'CONFIRMED',
      paymentStatus: 'SUCCEEDED',
      confirmedAt: new Date(),
    };

    // Run the $transaction callback with the prisma mock acting as the tx client
    const runTransaction = () =>
      (mockPrismaService.$transaction as jest.Mock).mockImplementation(
        async (cb: any) => cb(mockPrismaService),
      );

    it('confirms the reservation and flips the unit to RESERVED when it owns the lock', async () => {
      (mockPrismaService.reservation.findUnique as jest.Mock)
        // 1) initial lookup at top of confirmPayment
        .mockResolvedValueOnce(pendingReservation)
        // 2) re-read inside the transaction after the mutex update
        .mockResolvedValueOnce(confirmedReservation);
      // We win the mutex lock (PENDING -> CONFIRMED)
      (mockPrismaService.reservation.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });
      // Unit flip LOCKED/AVAILABLE -> RESERVED succeeds
      (mockPrismaService.unit.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });
      runTransaction();

      const result = await service.confirmPayment(reservationId, {
        paymentIntentId,
      } as any);

      expect(result.status).toBe('CONFIRMED');
      expect(mockPrismaService.reservation.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: reservationId, status: 'PENDING' },
          data: expect.objectContaining({
            status: 'CONFIRMED',
            paymentStatus: 'SUCCEEDED',
          }),
        }),
      );
      expect(mockPrismaService.unit.updateMany).toHaveBeenCalledWith({
        where: { id: 'unit-123', status: { in: ['LOCKED', 'AVAILABLE'] } },
        data: { status: 'RESERVED' },
      });
      // Side-effects run on the owning path
      expect(mockEmailService.sendBookingConfirmationEmail).toHaveBeenCalled();
      expect(mockReservationsGateway.emitUnitReserved).toHaveBeenCalledWith(
        'unit-123',
        reservationId,
      );
    });

    it('returns early without re-running side-effects when already confirmed', async () => {
      (mockPrismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        confirmedReservation,
      );

      const result = await service.confirmPayment(reservationId, {
        paymentIntentId,
      } as any);

      expect(result.status).toBe('CONFIRMED');
      // No transaction, no emails — webhook already handled everything
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
      expect(mockEmailService.sendBookingConfirmationEmail).not.toHaveBeenCalled();
    });

    it('skips side-effects when a concurrent webhook confirmed it during the transaction', async () => {
      (mockPrismaService.reservation.findUnique as jest.Mock)
        // 1) initial lookup: still PENDING
        .mockResolvedValueOnce(pendingReservation)
        // 2) re-read inside the transaction: a webhook already confirmed it
        .mockResolvedValueOnce(confirmedReservation);
      // We lose the mutex lock (count = 0)
      (mockPrismaService.reservation.updateMany as jest.Mock).mockResolvedValue({
        count: 0,
      });
      runTransaction();

      const result = await service.confirmPayment(reservationId, {
        paymentIntentId,
      } as any);

      expect(result.status).toBe('CONFIRMED');
      // We lost the race: must not touch the unit or send emails
      expect(mockPrismaService.unit.updateMany).not.toHaveBeenCalled();
      expect(mockEmailService.sendBookingConfirmationEmail).not.toHaveBeenCalled();
    });

    it('throws UNIT_NOT_AVAILABLE when we own the lock but the unit is gone', async () => {
      (mockPrismaService.reservation.findUnique as jest.Mock).mockResolvedValue(
        pendingReservation,
      );
      // We win the mutex lock...
      (mockPrismaService.reservation.updateMany as jest.Mock).mockResolvedValue({
        count: 1,
      });
      // ...but the unit is already SOLD/RESERVED -> 0 rows
      (mockPrismaService.unit.updateMany as jest.Mock).mockResolvedValue({
        count: 0,
      });
      runTransaction();

      await expect(
        service.confirmPayment(reservationId, { paymentIntentId } as any),
      ).rejects.toMatchObject({
        response: { error: { code: 'UNIT_NOT_AVAILABLE' } },
      });
    });

    it('throws PAYMENT_FAILED when the payment intent does not match', async () => {
      (mockPrismaService.reservation.findUnique as jest.Mock).mockResolvedValue({
        ...pendingReservation,
        paymentIntentId: 'pi_other',
      });

      await expect(
        service.confirmPayment(reservationId, { paymentIntentId } as any),
      ).rejects.toMatchObject({
        response: { error: { code: 'PAYMENT_FAILED' } },
      });
    });
  });
});
