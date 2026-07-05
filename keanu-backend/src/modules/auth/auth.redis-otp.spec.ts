import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/services/prisma.service';
import { EmailService } from '../notifications/email.service';
import { GeolocationService } from '../../common/services/geolocation.service';
import { ActivityLogService } from '../../common/services/activity-log.service';
import { RedisStateService } from '../../common/services/redis-state.service';

describe('AuthService Redis OTP', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
      create: jest.fn(),
    },
  };

  const emailService = {
    sendOtpEmail: jest.fn(),
    sendResetPasswordOtpEmail: jest.fn(),
  };

  const redisState = {
    getJson: jest.fn(),
    setJson: jest.fn(),
    del: jest.fn(),
    delMany: jest.fn(),
  };

  let service: AuthService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: EmailService, useValue: emailService },
        { provide: JwtService, useValue: { signAsync: jest.fn(), verify: jest.fn() } },
        { provide: ConfigService, useValue: { get: jest.fn() } },
        { provide: GeolocationService, useValue: { getCountryFromIp: jest.fn() } },
        { provide: ActivityLogService, useValue: { createActivityLog: jest.fn() } },
        { provide: RedisStateService, useValue: redisState },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  it('blocks resend when throttle key exists', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'test@example.com',
      isVerified: false,
    });
    redisState.getJson.mockResolvedValue({
      expiresAt: new Date(Date.now() + 30_000).toISOString(),
    });

    await expect(service.resendOtp('test@example.com')).rejects.toMatchObject({
      response: expect.objectContaining({
        error: expect.objectContaining({
          code: 'OTP_RATE_LIMIT_EXCEEDED',
        }),
      }),
    });
  });

  it('creates reset-password verified marker after OTP verification', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'test@example.com',
    });
    redisState.getJson.mockResolvedValue({
      code: '123456',
      email: 'test@example.com',
      userId: 'u1',
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      purpose: 'reset-password',
    });

    const result = await service.forgotPasswordVerifyOtp({
      email: 'test@example.com',
      code: '123456',
    });

    expect(result.verified).toBe(true);
    expect(redisState.setJson).toHaveBeenCalled();
  });
});
