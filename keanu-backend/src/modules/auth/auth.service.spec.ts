import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/services/prisma.service';
import { EmailService } from '../notifications/email.service';
import { GeolocationService } from '../../common/services/geolocation.service';
import { ActivityLogService } from '../../common/services/activity-log.service';
import { RedisStateService } from '../../common/services/redis-state.service';
import { GHLContactService } from '../integrations/ghl/ghl-contact.service';
import * as bcrypt from 'bcrypt';
import { RedisKeys } from '../../common/constants/redis-key.constants';

// Mock bcrypt so hash always returns a predictable value
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed_password'),
  compare: jest.fn(),
}));

// Prevent real AdminService require() inside service methods
jest.mock('../admin/admin.service', () => ({
  AdminService: {
    markUserOnline: jest.fn(),
    markUserOffline: jest.fn(),
  },
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwtService: any;
  let emailService: any;
  let redisState: any;
  let ghlContactService: any;

  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockJwtService = {
    signAsync: jest.fn(),
    verify: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const map: Record<string, string> = {
        JWT_ACCESS_EXPIRES_IN: '15m',
        JWT_REFRESH_EXPIRES_IN: '7d',
        JWT_ACCESS_SECRET: 'access_secret',
        JWT_REFRESH_SECRET: 'refresh_secret',
      };
      return map[key] ?? null;
    }),
  };

  const mockEmailService = {
    sendOtpEmail: jest.fn().mockResolvedValue(true),
    sendResetPasswordOtpEmail: jest.fn().mockResolvedValue(true),
    sendWelcomeEmail: jest.fn().mockResolvedValue(true),
  };

  const mockRedisState = {
    getJson: jest.fn(),
    setJson: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
    delMany: jest.fn().mockResolvedValue(undefined),
  };

  const mockGhlContactService = {
    upsertContactFromUser: jest.fn().mockResolvedValue('ghl-contact-123'),
  };

  const mockGeolocationService = {
    getCountryFromIp: jest.fn().mockResolvedValue({ country: 'UK', countryCode: 'GB' }),
  };

  const mockActivityLogService = {
    createActivityLog: jest.fn().mockResolvedValue(true),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: EmailService, useValue: mockEmailService },
        { provide: RedisStateService, useValue: mockRedisState },
        { provide: GHLContactService, useValue: mockGhlContactService },
        { provide: GeolocationService, useValue: mockGeolocationService },
        { provide: ActivityLogService, useValue: mockActivityLogService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    prisma = module.get(PrismaService);
    jwtService = module.get(JwtService);
    emailService = module.get(EmailService);
    redisState = module.get(RedisStateService);
    ghlContactService = module.get(GHLContactService);
  });

  // ---------------------------------------------------------------------------
  // register
  // ---------------------------------------------------------------------------
  describe('register', () => {
    const base = {
      email: 'test@example.com',
      password: 'password123',
      confirmPassword: 'password123',
      phoneNumber: '+1234567890',
      firstName: 'Test',
      lastName: 'User',
      agreedToPolicy: true,
    };

    it('throws POLICY_NOT_AGREED when agreedToPolicy is false', async () => {
      await expect(service.register({ ...base, agreedToPolicy: false })).rejects.toMatchObject({
        response: { error: { code: 'POLICY_NOT_AGREED' } },
      });
    });

    it('throws PASSWORD_MISMATCH when passwords differ', async () => {
      await expect(service.register({ ...base, confirmPassword: 'wrong' })).rejects.toMatchObject({
        response: { error: { code: 'PASSWORD_MISMATCH' } },
      });
    });

    it('throws ACCOUNT_LOCKED for deleted account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ id: '1', isDeleted: true, status: 'ACTIVE' });
      await expect(service.register(base)).rejects.toMatchObject({
        response: { error: { code: 'ACCOUNT_LOCKED' } },
      });
    });

    it('throws EMAIL_ALREADY_EXISTS for verified account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({ id: '1', email: base.email, isVerified: true, isDeleted: false, status: 'ACTIVE' });
      await expect(service.register(base)).rejects.toMatchObject({
        response: { error: { code: 'EMAIL_ALREADY_EXISTS' } },
      });
    });

    it('throws PHONE_ALREADY_EXISTS when phone belongs to another user', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null) // email lookup
        .mockResolvedValueOnce({ id: '2', email: 'other@example.com' }); // phone lookup
      await expect(service.register(base)).rejects.toMatchObject({
        response: { error: { code: 'PHONE_ALREADY_EXISTS' } },
      });
    });

    it('creates new user, calls GHL, sends OTP, returns requiresOtpVerification', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'new-user', email: base.email, role: 'BUYER' });
      // First getJson call: OTP throttle check (inside requireNoActiveOtp) -> null
      // Second getJson call: active OTP check -> null (so fresh OTP is created)
      redisState.getJson.mockResolvedValue(null);

      const result = await service.register(base);

      expect(prisma.user.create).toHaveBeenCalled();
      expect(ghlContactService.upsertContactFromUser).toHaveBeenCalledWith(
        'new-user', undefined, 'signup', undefined,
      );
      // saveOtpState writes two keys: otpCode + otpThrottle
      expect(redisState.setJson).toHaveBeenCalledTimes(2);
      expect(emailService.sendOtpEmail).toHaveBeenCalledWith(base.email, expect.any(String));
      expect(result.requiresOtpVerification).toBe(true);
      expect(result.message).toContain('Account created');
    });

    it('updates unverified existing user, calls GHL, sends OTP', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        id: 'unverified-1',
        email: base.email,
        isVerified: false,
        isDeleted: false,
        status: 'ACTIVE',
      });
      prisma.user.update.mockResolvedValue({ id: 'unverified-1', email: base.email, role: 'BUYER' });
      redisState.getJson.mockResolvedValue(null);

      const result = await service.register(base);

      expect(prisma.user.update).toHaveBeenCalled();
      expect(ghlContactService.upsertContactFromUser).toHaveBeenCalledWith(
        'unverified-1', undefined, 'signup', undefined,
      );
      expect(emailService.sendOtpEmail).toHaveBeenCalled();
      expect(result.requiresOtpVerification).toBe(true);
      expect(result.message).toContain('OTP sent');
    });

    it('skips sending new OTP when an active one already exists', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'new-user', email: base.email, role: 'BUYER' });
      const existingOtp = {
        code: '111111',
        email: base.email,
        userId: 'new-user',
        attempts: 0,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        purpose: 'account-verification',
      };
      // GHL upsert -> getOtpState (active OTP check) returns existing
      redisState.getJson.mockResolvedValue(existingOtp);

      const result = await service.register(base);

      expect(emailService.sendOtpEmail).not.toHaveBeenCalled();
      expect(result.otpExpiresAt).toBe(existingOtp.expiresAt);
    });
  });

  // ---------------------------------------------------------------------------
  // login
  // ---------------------------------------------------------------------------
  describe('login', () => {
    const dto = { email: 'test@example.com', password: 'password123' };
    const verifiedUser = {
      id: 'user-1',
      email: 'test@example.com',
      password: 'hashed_password',
      role: 'BUYER',
      isVerified: true,
      agreedToPolicy: true,
      status: 'ACTIVE',
      isDeleted: false,
      firstName: 'Test',
      lastName: 'User',
      phoneNumber: null,
      dateOfBirth: null,
      gender: null,
      address: null,
      city: null,
      country: null,
      avatarUrl: null,
      profileCompletionSkipped: false,
    };

    it('throws INVALID_CREDENTIALS when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.login(dto)).rejects.toMatchObject({
        response: { error: { code: 'INVALID_CREDENTIALS' } },
      });
    });

    it('throws ACCOUNT_LOCKED for deleted user', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...verifiedUser, isDeleted: true });
      await expect(service.login(dto)).rejects.toMatchObject({
        response: { error: { code: 'ACCOUNT_LOCKED' } },
      });
    });

    it('throws ACCOUNT_LOCKED for INACTIVE user', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...verifiedUser, status: 'INACTIVE' });
      await expect(service.login(dto)).rejects.toMatchObject({
        response: { error: { code: 'ACCOUNT_LOCKED' } },
      });
    });

    it('throws INVALID_CREDENTIALS on wrong password', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(false);
      await expect(service.login(dto)).rejects.toMatchObject({
        response: { error: { code: 'INVALID_CREDENTIALS' } },
      });
    });

    it('returns requiresOtpVerification and sends OTP for unverified user', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...verifiedUser, isVerified: false });
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(true);
      redisState.getJson.mockResolvedValue(null); // no active OTP

      const result = await service.login(dto);

      expect(result.requiresOtpVerification).toBe(true);
      expect(emailService.sendOtpEmail).toHaveBeenCalled();
    });

    it('returns requiresOtpVerification without re-sending when active OTP exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ ...verifiedUser, isVerified: false });
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(true);
      const activeOtp = { expiresAt: new Date(Date.now() + 60_000).toISOString() };
      redisState.getJson.mockResolvedValue(activeOtp);

      const result = await service.login(dto);

      expect(result.requiresOtpVerification).toBe(true);
      expect(emailService.sendOtpEmail).not.toHaveBeenCalled();
      expect(result.otpExpiresAt).toBe(activeOtp.expiresAt);
    });

    it('returns access + refresh tokens on successful login', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(true);
      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await service.login(dto);

      expect(jwtService.signAsync).toHaveBeenCalledTimes(2);
      expect(result.accessToken).toBe('access-token');
      expect(result.refreshToken).toBe('refresh-token');
      expect(result.user.id).toBe('user-1');
      expect(result.user.role).toBe('BUYER');
    });

    it('saves hashed refresh token to DB after successful login', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(true);
      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      await service.login(dto);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: expect.objectContaining({ refreshTokenHash: 'hashed_password' }),
      });
    });

    it('calls GHL upsert asynchronously after successful login', async () => {
      prisma.user.findUnique.mockResolvedValue(verifiedUser);
      (bcrypt.compare as jest.Mock).mockResolvedValueOnce(true);
      jwtService.signAsync.mockResolvedValue('token');

      await service.login(dto);
      // Flush microtask queue so the fire-and-forget .catch() chain resolves
      await new Promise(process.nextTick);

      expect(ghlContactService.upsertContactFromUser).toHaveBeenCalledWith(
        'user-1', undefined, 'login', undefined,
      );
    });
  });

  // ---------------------------------------------------------------------------
  // verifyOtp (account-verification)
  // ---------------------------------------------------------------------------
  describe('verifyOtp', () => {
    const dto = { email: 'test@example.com', code: '123456' };
    const baseUser = { id: 'u1', email: 'test@example.com', role: 'BUYER', isVerified: false, isDeleted: false, status: 'ACTIVE' };

    it('throws OTP_INVALID when no OTP state in redis', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      redisState.getJson.mockResolvedValue(null);
      await expect(service.verifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_INVALID when OTP purpose is wrong', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      redisState.getJson.mockResolvedValue({ code: '123456', attempts: 0, purpose: 'reset-password', userId: 'u1' });
      await expect(service.verifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_ATTEMPTS_EXCEEDED when attempts >= 5', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      redisState.getJson.mockResolvedValue({ code: '123456', attempts: 5, purpose: 'account-verification', userId: 'u1' });
      await expect(service.verifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_ATTEMPTS_EXCEEDED' } },
      });
    });

    it('increments attempts and throws OTP_INVALID on wrong code', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      const otpState = { code: '999999', attempts: 2, purpose: 'account-verification', userId: 'u1', email: 'test@example.com', expiresAt: new Date(Date.now() + 60_000).toISOString() };
      redisState.getJson.mockResolvedValue(otpState);

      await expect(service.verifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
      expect(redisState.setJson).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ attempts: 3 }),
        expect.any(Number),
      );
    });

    it('verifies successfully: marks user verified, sets verified redis key, clears otp keys, returns tokens', async () => {
      prisma.user.findUnique.mockResolvedValue(baseUser);
      redisState.getJson.mockResolvedValue({
        code: '123456', attempts: 0, purpose: 'account-verification', userId: 'u1',
        email: 'test@example.com', expiresAt: new Date(Date.now() + 60_000).toISOString(),
      });
      prisma.user.update.mockResolvedValue({ ...baseUser, isVerified: true });
      jwtService.signAsync.mockResolvedValue('token');

      const result = await service.verifyOtp(dto);

      // Verified state saved to redis
      expect(redisState.setJson).toHaveBeenCalledWith(
        RedisKeys.otpVerified('test@example.com'),
        expect.objectContaining({ userId: 'u1', code: '123456' }),
        expect.any(Number),
      );
      // OTP code and throttle keys deleted
      expect(redisState.del).toHaveBeenCalledWith(RedisKeys.otpCode('test@example.com'));
      expect(redisState.del).toHaveBeenCalledWith(RedisKeys.otpThrottle('test@example.com'));
      // User marked verified in DB
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { isVerified: true },
        select: expect.any(Object),
      });
      expect(result.accessToken).toBe('token');
      expect(result.user.isVerified).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // forgotPasswordRequest
  // ---------------------------------------------------------------------------
  describe('forgotPasswordRequest', () => {
    it('throws EMAIL_NOT_FOUND when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.forgotPasswordRequest({ email: 'x@x.com' })).rejects.toMatchObject({
        response: { error: { code: 'EMAIL_NOT_FOUND' } },
      });
    });

    it('throws ACCOUNT_NOT_VERIFIED when user is not verified', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com', isVerified: false });
      await expect(service.forgotPasswordRequest({ email: 'test@example.com' })).rejects.toMatchObject({
        response: { error: { code: 'ACCOUNT_NOT_VERIFIED' } },
      });
    });

    it('throws OTP_ALREADY_SENT when active OTP exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com', isVerified: true });
      redisState.getJson.mockResolvedValue({ expiresAt: new Date(Date.now() + 30_000).toISOString() });
      await expect(service.forgotPasswordRequest({ email: 'test@example.com' })).rejects.toMatchObject({
        response: { error: { code: 'OTP_ALREADY_SENT' } },
      });
    });

    it('sends reset-password OTP and returns otpExpiresAt', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com', isVerified: true });
      redisState.getJson.mockResolvedValue(null);

      const result = await service.forgotPasswordRequest({ email: 'test@example.com' });

      expect(emailService.sendResetPasswordOtpEmail).toHaveBeenCalledWith('test@example.com', expect.any(String));
      expect(result.otpExpiresAt).toBeDefined();
    });
  });

  // ---------------------------------------------------------------------------
  // forgotPasswordVerifyOtp
  // ---------------------------------------------------------------------------
  describe('forgotPasswordVerifyOtp', () => {
    const dto = { email: 'test@example.com', code: '123456' };

    it('throws OTP_INVALID when no OTP state', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue(null);
      await expect(service.forgotPasswordVerifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_INVALID when purpose is not reset-password', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue({ code: '123456', attempts: 0, purpose: 'account-verification', userId: 'u1' });
      await expect(service.forgotPasswordVerifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_ATTEMPTS_EXCEEDED when attempts >= 5', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue({ code: '123456', attempts: 5, purpose: 'reset-password', userId: 'u1' });
      await expect(service.forgotPasswordVerifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_ATTEMPTS_EXCEEDED' } },
      });
    });

    it('increments attempts on wrong code', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      const otpState = { code: '000000', attempts: 1, purpose: 'reset-password', userId: 'u1', email: 'test@example.com', expiresAt: new Date(Date.now() + 60_000).toISOString() };
      redisState.getJson.mockResolvedValue(otpState);

      await expect(service.forgotPasswordVerifyOtp(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
      expect(redisState.setJson).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ attempts: 2 }),
        expect.any(Number),
      );
    });

    it('verifies OTP, saves verified state, clears otp keys, returns verified: true', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue({
        code: '123456', attempts: 0, purpose: 'reset-password', userId: 'u1',
        email: 'test@example.com', expiresAt: new Date(Date.now() + 60_000).toISOString(),
      });

      const result = await service.forgotPasswordVerifyOtp(dto);

      expect(redisState.setJson).toHaveBeenCalledWith(
        RedisKeys.otpVerified('test@example.com'),
        expect.objectContaining({ userId: 'u1', code: '123456' }),
        expect.any(Number),
      );
      expect(redisState.del).toHaveBeenCalledWith(RedisKeys.otpCode('test@example.com'));
      expect(redisState.del).toHaveBeenCalledWith(RedisKeys.otpThrottle('test@example.com'));
      expect(result.verified).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // resetPassword
  // ---------------------------------------------------------------------------
  describe('resetPassword', () => {
    const dto = { email: 'test@example.com', code: '123456', newPassword: 'newpass123', confirmPassword: 'newpass123' };

    it('throws PASSWORD_MISMATCH when passwords differ', async () => {
      await expect(service.resetPassword({ ...dto, confirmPassword: 'different' })).rejects.toMatchObject({
        response: { error: { code: 'PASSWORD_MISMATCH' } },
      });
    });

    it('throws EMAIL_NOT_FOUND when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(service.resetPassword(dto)).rejects.toMatchObject({
        response: { error: { code: 'EMAIL_NOT_FOUND' } },
      });
    });

    it('throws OTP_INVALID when no verified OTP state in redis', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue(null);
      await expect(service.resetPassword(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_INVALID when code in verified state does not match', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue({ userId: 'u1', code: '000000', verifiedAt: new Date().toISOString() });
      await expect(service.resetPassword(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_INVALID when verified state belongs to different user', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue({ userId: 'other-user', code: '123456', verifiedAt: new Date().toISOString() });
      await expect(service.resetPassword(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_INVALID' } },
      });
    });

    it('throws OTP_EXPIRED when verified state is older than 30 minutes', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      const oldDate = new Date(Date.now() - 31 * 60 * 1000).toISOString();
      redisState.getJson.mockResolvedValue({ userId: 'u1', code: '123456', verifiedAt: oldDate });
      await expect(service.resetPassword(dto)).rejects.toMatchObject({
        response: { error: { code: 'OTP_EXPIRED' } },
      });
    });

    it('resets password: hashes new password, updates DB, clears OTP state', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'test@example.com' });
      redisState.getJson.mockResolvedValue({ userId: 'u1', code: '123456', verifiedAt: new Date().toISOString() });

      const result = await service.resetPassword(dto);

      expect(bcrypt.hash).toHaveBeenCalledWith('newpass123', 10);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'u1' },
        data: { password: 'hashed_password' },
      });
      expect(redisState.delMany).toHaveBeenCalled();
      expect(result.message).toContain('Password reset successful');
    });
  });
});
