import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { PrismaService } from '../../common/services/prisma.service';
import { GHLContactService } from '../integrations/ghl/ghl-contact.service';
import { EmailService } from '../notifications/email.service';
import { ReservationsGateway } from '../reservations/reservations.gateway';
import { RedisStateService } from '../../common/services/redis-state.service';
import { RedisKeys } from '../../common/constants/redis-key.constants';

describe('PaymentsService', () => {
  let service: PaymentsService;

  const mockPrismaService = {
    user: { findUnique: jest.fn() },
    unit: { updateMany: jest.fn() },
    reservation: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    shortlist: { findMany: jest.fn().mockResolvedValue([]) },
  };

  const mockGHLContactService = {
    upsertContactFromUser: jest.fn().mockResolvedValue(true),
  };

  const mockEmailService = {
    sendBookingConfirmationEmail: jest.fn().mockResolvedValue(true),
    sendDepositReceivedEmail: jest.fn().mockResolvedValue(true),
    sendAdminSaleNotificationEmail: jest.fn().mockResolvedValue(true),
    sendUnitReservedAlertEmail: jest.fn().mockResolvedValue(true),
  };

  const mockReservationsGateway = {
    emitUnitReserved: jest.fn(),
    emitReservationUpdated: jest.fn(),
    emitReservationCancelled: jest.fn(),
  };

  const mockRedisStateService = {
    del: jest.fn().mockResolvedValue(undefined),
    delByPrefix: jest.fn().mockResolvedValue(undefined),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'STRIPE_SECRET_KEY') return 'sk_test_dummy';
      if (key === 'STRIPE_WEBHOOK_SECRET') return 'whsec_test';
      return undefined;
    }),
  };

  // Stripe SDK mock injected onto the service instance
  const mockStripe = {
    paymentIntents: {
      create: jest.fn(),
      retrieve: jest.fn(),
    },
    refunds: {
      create: jest.fn(),
    },
    webhooks: {
      constructEvent: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: GHLContactService, useValue: mockGHLContactService },
        { provide: EmailService, useValue: mockEmailService },
        { provide: ReservationsGateway, useValue: mockReservationsGateway },
        { provide: RedisStateService, useValue: mockRedisStateService },
      ],
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);

    // Inject the fake Stripe client and webhook secret (private fields)
    (service as any).stripe = mockStripe;
    (service as any).webhookSecret = 'whsec_test';
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createPaymentIntent', () => {
    it('creates a Stripe PaymentIntent and returns client secret + id', async () => {
      mockStripe.paymentIntents.create.mockResolvedValue({
        id: 'pi_123',
        client_secret: 'pi_123_secret',
      });

      const result = await service.createPaymentIntent({
        amount: 5000,
        currency: 'usd',
        productName: 'Deposit',
      });

      expect(result).toEqual({
        clientSecret: 'pi_123_secret',
        paymentIntentId: 'pi_123',
      });
      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 5000,
          currency: 'usd',
          payment_method_types: ['card'],
          metadata: expect.objectContaining({ productName: 'Deposit' }),
        }),
      );
    });

    it('throws if Stripe is not configured', async () => {
      (service as any).stripe = undefined;

      await expect(service.createPaymentIntent()).rejects.toThrow(
        /Stripe is not configured/,
      );
    });
  });

  describe('createReservationPaymentIntent', () => {
    const userId = 'user-1';
    const reservationId = 'res-1';

    const completeUser = {
      id: userId,
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane@example.com',
      phoneNumber: '+15551234567',
    };

    const pendingReservation = {
      id: reservationId,
      userId,
      status: 'PENDING',
      unitId: 'unit-1',
      projectId: 'project-1',
      depositAmount: 100,
      expiresAt: new Date(Date.now() + 600000),
      unit: {
        id: 'unit-1',
        unitNumber: 'A1',
        unitType: 'Villa',
        price: 200000,
        launchPrice: null,
      },
    };

    it('creates an intent for a valid pending reservation and stores the id', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(completeUser);
      mockPrismaService.reservation.findFirst.mockResolvedValue(
        pendingReservation,
      );
      mockStripe.paymentIntents.create.mockResolvedValue({
        id: 'pi_res_1',
        client_secret: 'pi_res_1_secret',
      });

      const result = await service.createReservationPaymentIntent(
        reservationId,
        userId,
        { paymentMethod: 'stripe' } as any,
      );

      expect(result.paymentIntentId).toBe('pi_res_1');
      // Deposit of $100 -> 10000 cents
      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 10000,
          metadata: expect.objectContaining({ reservationId, userId }),
        }),
      );
      // Intent id is persisted so the webhook can match it later
      expect(mockPrismaService.reservation.update).toHaveBeenCalledWith({
        where: { id: reservationId },
        data: { paymentIntentId: 'pi_res_1', paymentMethod: 'stripe' },
      });
    });

    it('rejects when the profile is incomplete', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...completeUser,
        phoneNumber: null,
      });

      await expect(
        service.createReservationPaymentIntent(reservationId, userId, {
          paymentMethod: 'stripe',
        } as any),
      ).rejects.toMatchObject({
        response: { error: { code: 'PROFILE_INCOMPLETE' } },
      });
    });

    it('rejects a non-pending reservation', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(completeUser);
      mockPrismaService.reservation.findFirst.mockResolvedValue({
        ...pendingReservation,
        status: 'CONFIRMED',
      });

      await expect(
        service.createReservationPaymentIntent(reservationId, userId, {
          paymentMethod: 'stripe',
        } as any),
      ).rejects.toMatchObject({
        response: { error: { code: 'VALIDATION_ERROR' } },
      });
    });

    it('rejects an expired reservation', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(completeUser);
      mockPrismaService.reservation.findFirst.mockResolvedValue({
        ...pendingReservation,
        expiresAt: new Date(Date.now() - 1000),
      });

      await expect(
        service.createReservationPaymentIntent(reservationId, userId, {
          paymentMethod: 'stripe',
        } as any),
      ).rejects.toMatchObject({
        response: { error: { code: 'VALIDATION_ERROR' } },
      });
    });

    it('rejects unsupported payment methods', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(completeUser);
      mockPrismaService.reservation.findFirst.mockResolvedValue(
        pendingReservation,
      );

      await expect(
        service.createReservationPaymentIntent(reservationId, userId, {
          paymentMethod: 'paypal',
        } as any),
      ).rejects.toMatchObject({
        response: { error: { code: 'VALIDATION_ERROR' } },
      });
    });
  });

  describe('handleWebhook signature/config guards', () => {
    it('rejects when Stripe is not configured', async () => {
      (service as any).stripe = undefined;

      await expect(
        service.handleWebhook(Buffer.from('{}'), 'sig'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when webhook secret is missing', async () => {
      (service as any).webhookSecret = '';

      await expect(
        service.handleWebhook(Buffer.from('{}'), 'sig'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when the signature header is missing', async () => {
      await expect(
        service.handleWebhook(Buffer.from('{}'), ''),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects when signature verification fails', async () => {
      mockStripe.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('bad signature');
      });

      await expect(
        service.handleWebhook(Buffer.from('{}'), 'sig'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('routes payment_intent.succeeded events to the success handler', async () => {
      const pi = { id: 'pi_route', metadata: {}, amount: 1000, currency: 'usd' };
      mockStripe.webhooks.constructEvent.mockReturnValue({
        id: 'evt_1',
        type: 'payment_intent.succeeded',
        data: { object: pi },
      });
      const spy = jest
        .spyOn(service, 'handlePaymentIntentSucceeded')
        .mockResolvedValue(undefined as any);

      const result = await service.handleWebhook(Buffer.from('{}'), 'sig');

      expect(result).toEqual({ received: true });
      expect(spy).toHaveBeenCalledWith(pi);
    });
  });

  describe('handlePaymentIntentSucceeded', () => {
    const baseReservation = {
      id: 'res-1',
      userId: 'user-1',
      unitId: 'unit-1',
      status: 'PENDING',
      paymentStatus: 'PENDING',
      paymentIntentId: 'pi_1',
      depositAmount: 100,
      buyerEmail: 'jane@example.com',
      buyerName: 'Jane Doe',
      buyerPhone: '+15551234567',
      unit: {
        id: 'unit-1',
        unitNumber: 'A1',
        unitType: 'Villa',
        project: { name: 'Keanu', location: 'Bali' },
      },
      user: { email: 'jane@example.com', firstName: 'Jane' },
    };

    const paymentIntent = {
      id: 'pi_1',
      amount: 10000,
      currency: 'usd',
      metadata: { reservationId: 'res-1' },
    } as any;

    it('confirms the reservation, marks unit RESERVED and invalidates villa caches', async () => {
      mockPrismaService.reservation.findFirst.mockResolvedValue(
        baseReservation,
      );
      // Atomic mutex lock: PENDING -> CONFIRMED/SUCCEEDED succeeds (we own the flow)
      mockPrismaService.reservation.updateMany.mockResolvedValue({ count: 1 });
      // Atomic LOCKED/AVAILABLE -> RESERVED succeeds
      mockPrismaService.unit.updateMany.mockResolvedValue({ count: 1 });
      mockPrismaService.reservation.update.mockResolvedValue(baseReservation);

      await service.handlePaymentIntentSucceeded(paymentIntent);

      // The reservation is locked + confirmed atomically via updateMany
      expect(mockPrismaService.reservation.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'res-1', status: 'PENDING' },
          data: expect.objectContaining({
            paymentStatus: 'SUCCEEDED',
            status: 'CONFIRMED',
          }),
        }),
      );
      expect(mockPrismaService.unit.updateMany).toHaveBeenCalledWith({
        where: { id: 'unit-1', status: { in: ['LOCKED', 'AVAILABLE'] } },
        data: { status: 'RESERVED' },
      });
      // Cache invalidation so the frontend grid stops showing HELD/AVAILABLE
      expect(mockRedisStateService.del).toHaveBeenCalledWith(
        RedisKeys.villaById('unit-1'),
      );
      expect(mockRedisStateService.delByPrefix).toHaveBeenCalledWith(
        RedisKeys.villasListPrefix(),
      );
      // Realtime notification
      expect(mockReservationsGateway.emitUnitReserved).toHaveBeenCalledWith(
        'unit-1',
        'res-1',
      );
    });

    it('refunds and cancels when the unit is no longer available', async () => {
      mockPrismaService.reservation.findFirst.mockResolvedValue(
        baseReservation,
      );
      // We win the reservation mutex lock...
      mockPrismaService.reservation.updateMany.mockResolvedValue({ count: 1 });
      // ...but the unit is already SOLD/RESERVED -> 0 rows updated
      mockPrismaService.unit.updateMany.mockResolvedValue({ count: 0 });
      mockPrismaService.reservation.update.mockResolvedValue(baseReservation);
      mockStripe.refunds.create.mockResolvedValue({ id: 're_1' });

      await service.handlePaymentIntentSucceeded(paymentIntent);

      // Automatic refund issued
      expect(mockStripe.refunds.create).toHaveBeenCalledWith(
        expect.objectContaining({ payment_intent: 'pi_1' }),
      );
      // Reservation rolled back to CANCELLED + refunded, confirmedAt cleared
      expect(mockPrismaService.reservation.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'res-1' },
          data: {
            status: 'CANCELLED',
            paymentStatus: 'REFUNDED',
            confirmedAt: null,
          },
        }),
      );
      expect(
        mockReservationsGateway.emitReservationCancelled,
      ).toHaveBeenCalledWith('res-1', 'unit-1');
      // Cache still invalidated to reflect true unit status
      expect(mockRedisStateService.delByPrefix).toHaveBeenCalledWith(
        RedisKeys.villasListPrefix(),
      );
      // No confirmation email on the cancelled path
      expect(mockEmailService.sendBookingConfirmationEmail).not.toHaveBeenCalled();
    });

    it('is idempotent for an already SUCCEEDED/CONFIRMED reservation', async () => {
      mockPrismaService.reservation.findFirst.mockResolvedValue({
        ...baseReservation,
        status: 'CONFIRMED',
        paymentStatus: 'SUCCEEDED',
      });

      await service.handlePaymentIntentSucceeded(paymentIntent);

      expect(mockPrismaService.reservation.updateMany).not.toHaveBeenCalled();
      expect(mockPrismaService.unit.updateMany).not.toHaveBeenCalled();
      expect(mockPrismaService.reservation.update).not.toHaveBeenCalled();
    });

    it('skips the success flow when a concurrent request already confirmed it', async () => {
      mockPrismaService.reservation.findFirst.mockResolvedValue(
        baseReservation,
      );
      // We lose the mutex lock (count = 0)...
      mockPrismaService.reservation.updateMany.mockResolvedValue({ count: 0 });
      // ...and the re-read shows a concurrent request already confirmed it
      mockPrismaService.reservation.findUnique.mockResolvedValue({
        ...baseReservation,
        status: 'CONFIRMED',
        paymentStatus: 'SUCCEEDED',
      });

      await service.handlePaymentIntentSucceeded(paymentIntent);

      // We must NOT touch the unit or send emails when we lost the race
      expect(mockPrismaService.unit.updateMany).not.toHaveBeenCalled();
      expect(mockStripe.refunds.create).not.toHaveBeenCalled();
      expect(
        mockEmailService.sendBookingConfirmationEmail,
      ).not.toHaveBeenCalled();
    });
  });

  describe('refundPaymentIntent', () => {
    it('returns true when Stripe refund succeeds', async () => {
      mockStripe.refunds.create.mockResolvedValue({ id: 're_ok' });

      await expect(service.refundPaymentIntent('pi_1')).resolves.toBe(true);
    });

    it('returns false when Stripe refund throws', async () => {
      mockStripe.refunds.create.mockRejectedValue(new Error('refund failed'));

      await expect(service.refundPaymentIntent('pi_1')).resolves.toBe(false);
    });

    it('returns false when Stripe is not configured', async () => {
      (service as any).stripe = undefined;

      await expect(service.refundPaymentIntent('pi_1')).resolves.toBe(false);
    });
  });
});
