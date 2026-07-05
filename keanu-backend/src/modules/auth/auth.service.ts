import {
  Injectable,
  Inject,
  Optional,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/services/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import {
  ForgotPasswordRequestDto,
  ForgotPasswordVerifyOtpDto,
  ResetPasswordDto,
} from './dto/forgot-password.dto';
import { UpdatePasswordDto } from './dto/update-password.dto';
import { EmailService } from '../notifications/email.service';
import { throwError } from '../../common/utils/error.utils';
import {
  GHLContactService,
  GHLEventType,
} from '../integrations/ghl/ghl-contact.service';
import { GeolocationService } from '../../common/services/geolocation.service';
import { getClientIp } from '../../common/utils/ip.utils';
import { ActivityLogService } from '../../common/services/activity-log.service';
import * as bcrypt from 'bcrypt';
import type { Request } from 'express';
import { RedisStateService } from '../../common/services/redis-state.service';
import {
  RedisKeys,
  RedisTtl,
} from '../../common/constants/redis-key.constants';

type RedisOtpPayload = {
  code: string;
  email: string;
  userId: string;
  attempts: number;
  expiresAt: string;
  purpose: 'account-verification' | 'reset-password';
};

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
    private jwtService: JwtService,
    private config: ConfigService,
    private readonly geolocationService: GeolocationService,
    private readonly activityLogService: ActivityLogService,
    private readonly redisState: RedisStateService,
    @Optional() private readonly ghlContactService?: GHLContactService,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private async getOtpState(email: string): Promise<RedisOtpPayload | null> {
    return this.redisState.getJson<RedisOtpPayload>(
      RedisKeys.otpCode(this.normalizeEmail(email)),
    );
  }

  private async saveOtpState(payload: RedisOtpPayload): Promise<void> {
    const ttlMs = RedisTtl.OTP_CODE * 1000;
    const throttleMs = RedisTtl.OTP_RESEND_LOCK * 1000;
    const email = this.normalizeEmail(payload.email);

    await this.redisState.setJson(RedisKeys.otpCode(email), payload, ttlMs);
    await this.redisState.setJson(
      RedisKeys.otpThrottle(email),
      { expiresAt: payload.expiresAt, purpose: payload.purpose },
      throttleMs,
    );
  }

  private async clearOtpState(email: string): Promise<void> {
    const normalized = this.normalizeEmail(email);
    await this.redisState.delMany([
      RedisKeys.otpCode(normalized),
      RedisKeys.otpThrottle(normalized),
      RedisKeys.otpVerified(normalized),
    ]);
  }

  private async createAndSendOtp(
    userId: string,
    email: string,
    purpose: 'account-verification' | 'reset-password',
  ): Promise<string> {
    const normalized = this.normalizeEmail(email);
    const otpCode = this.generateOtp();
    const expiresAt = new Date(
      Date.now() + RedisTtl.OTP_CODE * 1000,
    ).toISOString();

    await this.saveOtpState({
      code: otpCode,
      email: normalized,
      userId,
      attempts: 0,
      expiresAt,
      purpose,
    });

    try {
      if (purpose === 'reset-password') {
        await this.emailService.sendResetPasswordOtpEmail(normalized, otpCode);
      } else {
        await this.emailService.sendOtpEmail(normalized, otpCode);
      }
    } catch (error) {
      await this.clearOtpState(normalized);
      const errorMessage =
        error?.message || 'Unable to send OTP email. Please try again.';
      throwError('EMAIL_SEND_FAILED', errorMessage);
    }

    return expiresAt;
  }

  private async requireNoActiveOtp(email: string): Promise<void> {
    const throttle = await this.redisState.getJson<{ expiresAt: string }>(
      RedisKeys.otpThrottle(this.normalizeEmail(email)),
    );

    if (throttle?.expiresAt) {
      const remainingSeconds = Math.ceil(
        (new Date(throttle.expiresAt).getTime() - Date.now()) / 1000,
      );
      if (remainingSeconds > 0) {
        throwError(
          'OTP_RATE_LIMIT_EXCEEDED',
          `Please wait ${remainingSeconds} more seconds before requesting a new OTP code. The current OTP is still valid.`,
        );
      }
    }
  }

  /**
   * Upsert GHL contact asynchronously (non-blocking)
   * Called after:
   * - Registration (with email and interest)
   * - OTP verification (update with verified status)
   * - Profile completion/update (update with full profile data)
   */
  private async upsertGHLContactAsync(
    userId: string,
    eventType?: GHLEventType | GHLEventType[],
    metadata?: { unitId?: string; [key: string]: any },
  ): Promise<boolean> {
    if (!this.ghlContactService) {
      return false;
    }

    try {
      // Upsert contact - service will fetch user data from database
      const contactId = await this.ghlContactService.upsertContactFromUser(
        userId,
        undefined,
        eventType,
        metadata,
      );
      return !!contactId;
    } catch (error) {
      console.error('GHL contact upsert failed:', error);
      return false;
    }
  }

  async register(registerDto: RegisterDto, req?: Request) {
    const {
      email,
      password,
      confirmPassword,
      phoneNumber,
      referral,
      fbclid,
      firstName,
      lastName,
      interest,
      agreedToPolicy,
    } = registerDto;

    // Validate policy agreement
    if (!agreedToPolicy) {
      throwError(
        'POLICY_NOT_AGREED',
        'You must agree to the Terms and Privacy Policy to create an account',
      );
    }

    // Validate password match
    if (password !== confirmPassword) {
      throwError('PASSWORD_MISMATCH', 'Password confirmation does not match');
    }

    // Auto-detect country from IP address
    let detectedCountry: string | null = null;
    if (req) {
      const clientIp = getClientIp(req);
      if (clientIp) {
        try {
          const geoData =
            await this.geolocationService.getCountryFromIp(clientIp);
          if (geoData?.country) {
            detectedCountry = geoData.country;
            console.log('Auto-detected country from IP:', {
              ip: clientIp,
              country: detectedCountry,
              countryCode: geoData.countryCode,
            });
          }
        } catch (error) {
          console.error('Failed to detect country from IP:', error);
          // Continue registration even if geolocation fails
        }
      }
    }

    // Check if email already exists
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    // Check if account is locked (INACTIVE or soft-deleted)
    if (
      existingUser &&
      (existingUser.isDeleted || existingUser.status === 'INACTIVE')
    ) {
      throwError('ACCOUNT_LOCKED', 'Your account has been locked');
    }

    // Check if phone number already exists (only block if it belongs to a different email)
    if (phoneNumber) {
      const existingPhone = await this.prisma.user.findUnique({
        where: { phoneNumber },
      });

      if (existingPhone && existingPhone.email !== email) {
        throwError('PHONE_ALREADY_EXISTS', 'Phone number is already in use');
      }
    }

    // Case 3: Account exists and is already verified — block registration
    if (existingUser && existingUser.isVerified) {
      throwError(
        'EMAIL_ALREADY_EXISTS',
        'Email is already in use. Please login.',
      );
    }

    let user: { id: string; email: string | null; role: string };
    let isNewUser = false;

    // Case 2: Account exists but not yet verified — update info and re-send OTP
    if (existingUser && !existingUser.isVerified) {
      const hashedPassword = await bcrypt.hash(password, 10);
      user = await this.prisma.user.update({
        where: { id: existingUser.id },
        data: {
          password: hashedPassword,
          phoneNumber: phoneNumber || null,
          firstName: firstName || existingUser.firstName,
          lastName: lastName || existingUser.lastName,
          interest: interest || existingUser.interest,
          country: detectedCountry || existingUser.country,
          referral: referral || existingUser.referral,
          // Persist fbclid so it's available for GHL attribution at sign-up.
          // Keep the existing value if a fresh click code isn't provided.
          fbclid: fbclid || existingUser.fbclid,
          agreedToPolicy: true,
          policyAgreedAt: new Date(),
          // isVerified stays false — user must complete OTP
        },
        select: { id: true, email: true, role: true },
      });

      // Upsert GHL contact for unverified account update/signup retry (sync, blocking to ensure contact ID is present for OTP email)
      const metadata = referral ? { referral } : undefined;
      const upsertSuccess = await this.upsertGHLContactAsync(user.id, 'signup', metadata);
      if (!upsertSuccess) {
        throwError('EMAIL_SEND_FAILED', 'Unable to send verification email. Please try again.');
      }
    } else {
      // Case 1: Brand new account — create unverified
      isNewUser = true;
      const hashedPassword = await bcrypt.hash(password, 10);
      user = await this.prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          phoneNumber: phoneNumber || null,
          firstName: firstName || null,
          lastName: lastName || null,
          interest: interest || null,
          referral: referral || null,
          // Facebook Click ID for Meta attribution, forwarded to GHL on sign-up.
          fbclid: fbclid || null,
          role: 'BUYER',
          isVerified: false, // Must verify via OTP
          country: detectedCountry,
          agreedToPolicy: true,
          policyAgreedAt: new Date(),
        },
        select: { id: true, email: true, role: true },
      });

      // Upsert GHL contact for brand new signups (sync, blocking to ensure contact ID is present for OTP email)
      const metadata = referral ? { referral } : undefined;
      const upsertSuccess = await this.upsertGHLContactAsync(user.id, 'signup', metadata);
      if (!upsertSuccess) {
        throwError('EMAIL_SEND_FAILED', 'Unable to send verification email. Please try again.');
      }
    }

    // ----------------------------------------------------------------
    // OTP Flow — check if an active OTP already exists for this user.
    // If yes, skip creating a new one (avoid rate-limit collisions).
    // If no, generate a fresh OTP and send the email.
    // ----------------------------------------------------------------
    const trimmedEmail = this.normalizeEmail(email);
    const activeOtp = await this.getOtpState(trimmedEmail);
    const otpExpiresAt = activeOtp?.expiresAt
      ? activeOtp.expiresAt
      : await this.createAndSendOtp(
          user.id,
          trimmedEmail,
          'account-verification',
        );

    return {
      requiresOtpVerification: true,
      email: user.email,
      otpExpiresAt,
      message: isNewUser
        ? 'Account created! Please check your email for the OTP verification code.'
        : 'OTP sent to your email. Please verify your account.',
    };
  }

  async resendOtp(email: string) {
    // Validate email parameter
    if (!email || typeof email !== 'string' || !email.trim()) {
      throwError('REQUIRED_FIELD_MISSING', 'Email is required');
    }

    const trimmedEmail = email.trim().toLowerCase();

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email: trimmedEmail },
    });

    if (!user) {
      throwError('EMAIL_NOT_FOUND', 'Email does not exist in the system');
    }

    if (user.isVerified) {
      throwError('ACCOUNT_ALREADY_VERIFIED', 'Account is already verified');
    }

    await this.requireNoActiveOtp(trimmedEmail);

    const expiresAt = await this.createAndSendOtp(
      user.id,
      trimmedEmail,
      'account-verification',
    );

    return {
      message: 'New OTP has been sent to your email',
      otpExpiresAt: expiresAt,
    };
  }

  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const { email, code } = verifyOtpDto;

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throwError('EMAIL_NOT_FOUND', 'Email does not exist in the system');
    }

    // Check if account is locked (deleted or INACTIVE)
    if (user.isDeleted || user.status === 'INACTIVE') {
      throwError('ACCOUNT_LOCKED', 'Your account has been locked');
    }

    if (user.isVerified) {
      throwError('ACCOUNT_ALREADY_VERIFIED', 'Account is already verified');
    }

    const otp = await this.getOtpState(email);

    if (!otp || otp.purpose !== 'account-verification') {
      throwError('OTP_INVALID', 'OTP code is invalid or has expired');
    }

    if (otp.attempts >= 5) {
      throwError(
        'OTP_ATTEMPTS_EXCEEDED',
        'Maximum attempts exceeded. Please request a new OTP code.',
      );
    }

    if (otp.code !== code) {
      await this.saveOtpState({
        ...otp,
        attempts: otp.attempts + 1,
      });
      throwError('OTP_INVALID', 'OTP code is invalid or has expired');
    }

    await this.redisState.setJson(
      RedisKeys.otpVerified(this.normalizeEmail(email)),
      { verifiedAt: new Date().toISOString(), userId: otp.userId, code },
      RedisTtl.OTP_VERIFY_WINDOW * 1000,
    );
    await this.redisState.del(RedisKeys.otpCode(this.normalizeEmail(email)));
    await this.redisState.del(RedisKeys.otpThrottle(this.normalizeEmail(email)));

    // Update user as verified
    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: { isVerified: true },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        avatarUrl: true,
        phoneNumber: true,
        dateOfBirth: true,
        gender: true,
        address: true,
        city: true,
        country: true,
        interest: true,
        isVerified: true,
        profileCompletionSkipped: true,
      },
    });

    // Upsert GHL contact after OTP verification (async, non-blocking)
    this.upsertGHLContactAsync(user.id).catch((error) => {
      // Log error but don't fail OTP verification
      console.error(
        'Failed to upsert GHL contact after OTP verification:',
        error,
      );
    });

    // Send welcome email after first successful OTP verification (async, non-blocking)
    // Do not block activation/login flow if email delivery fails.
    if (updatedUser.email) {
      this.emailService
        .sendWelcomeEmail(updatedUser.email, updatedUser.firstName || undefined)
        .catch((error) => {
          console.error(
            'Failed to send welcome email after OTP verification:',
            error,
          );
        });
    }

    // Check if profile is completed
    const profileCompleted = !!(
      updatedUser.firstName &&
      updatedUser.lastName &&
      updatedUser.phoneNumber &&
      updatedUser.dateOfBirth &&
      updatedUser.gender &&
      updatedUser.address &&
      updatedUser.city &&
      updatedUser.country
    );

    // Generate tokens (access token + refresh token) for auto-login
    if (!updatedUser.email) {
      throwError('UNAUTHORIZED', 'User email not found');
    }

    const payload = {
      sub: updatedUser.id,
      email: updatedUser.email,
      role: user.role,
    };

    const { accessToken, refreshToken, accessExpiresAt, refreshExpiresAt } =
      await this.getTokens(payload);

    // Save refresh token to database
    await this.saveRefreshToken(updatedUser.id, refreshToken, refreshExpiresAt);

    // Mark user as online
    try {
      // Use require to avoid circular dependency and TypeScript module resolution issues
      // This is safe because AdminService is a static class with static methods
      const AdminServiceModule = require('../admin/admin.service');
      const AdminService = AdminServiceModule.AdminService;
      if (AdminService && typeof AdminService.markUserOnline === 'function') {
        AdminService.markUserOnline(updatedUser.id);
      }
    } catch (error) {
      // Don't fail login if online tracking fails
      console.error('Failed to mark user online:', error);
    }

    // Log login activity
    this.activityLogService
      .createActivityLog({
        userId: updatedUser.id,
        action: 'LOGIN',
        entity: 'User',
        entityId: updatedUser.id,
        metadata: { method: 'otp' },
      })
      .catch((err) => console.error('Failed to log login activity:', err));

    return {
      message: 'Verification successful! Your account has been activated.',
      accessToken,
      refreshToken, // Trả về để controller set vào cookie
      expiresAt: accessExpiresAt.toISOString(),
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        avatarUrl: updatedUser.avatarUrl,
        avatarStorage: updatedUser.avatarUrl
          ? updatedUser.avatarUrl.includes('cloudinary.com')
            ? 'cloudinary'
            : 'local'
          : null,
        role: user.role,
        isVerified: updatedUser.isVerified,
        profileCompleted,
        profileCompletionSkipped: updatedUser.profileCompletionSkipped,
      },
    };
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // Find user by email with profile fields
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        password: true,
        role: true,
        isVerified: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        dateOfBirth: true,
        gender: true,
        address: true,
        city: true,
        country: true,
        avatarUrl: true,
        profileCompletionSkipped: true,
        agreedToPolicy: true,
        isDeleted: true,
        status: true,
      },
    });

    if (!user) {
      throwError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Check if account is locked (deleted or INACTIVE)
    if (user.isDeleted || user.status === 'INACTIVE') {
      throwError('ACCOUNT_LOCKED', 'Your account has been locked');
    }

    // Check password
    if (!user.password) {
      throwError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throwError('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    // Check email exists
    if (!user.email) {
      throwError('UNAUTHORIZED', 'User email not found');
    }

    // Check if user has agreed to policy
    if (!user.agreedToPolicy) {
      throwError(
        'POLICY_NOT_AGREED',
        'You must agree to the Terms and Privacy Policy before logging in',
      );
    }

    // Check if user is verified — if not, send OTP and require verification
    if (!user.isVerified) {
      const trimmedEmail = this.normalizeEmail(user.email);
      const activeOtp = await this.getOtpState(trimmedEmail);
      const otpExpiresAt = activeOtp?.expiresAt
        ? activeOtp.expiresAt
        : await this.createAndSendOtp(
            user.id,
            trimmedEmail,
            'account-verification',
          );

      return {
        requiresOtpVerification: true,
        email: user.email,
        otpExpiresAt,
        message:
          'Your account is not verified. Please check your email for the OTP verification code.',
      };
    }

    // Check if profile is completed
    const profileCompleted = !!(
      user.firstName &&
      user.lastName &&
      user.phoneNumber &&
      user.dateOfBirth &&
      user.gender &&
      user.address &&
      user.city &&
      user.country
    );

    // Generate tokens (access token + refresh token)
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    // Generate both access token and refresh token
    const { accessToken, refreshToken, accessExpiresAt, refreshExpiresAt } =
      await this.getTokens(payload);

    // Save refresh token to database
    await this.saveRefreshToken(user.id, refreshToken, refreshExpiresAt);

    // Mark user as online
    try {
      // Use require to avoid circular dependency and TypeScript module resolution issues
      // This is safe because AdminService is a static class with static methods
      const AdminServiceModule = require('../admin/admin.service');
      const AdminService = AdminServiceModule.AdminService;
      if (AdminService && typeof AdminService.markUserOnline === 'function') {
        AdminService.markUserOnline(user.id);
      }
    } catch (error) {
      // Don't fail login if online tracking fails
      console.error('Failed to mark user online:', error);
    }

    // Log login activity
    this.activityLogService
      .createActivityLog({
        userId: user.id,
        action: 'LOGIN',
        entity: 'User',
        entityId: user.id,
        metadata: { method: 'password' },
      })
      .catch((err) => console.error('Failed to log login activity:', err));

    // Upsert GHL contact after login (async, non-blocking)
    this.upsertGHLContactAsync(user.id, 'login').catch((error) => {
      // Log error but don't fail login
      console.error('Failed to upsert GHL contact after login:', error);
    });

    return {
      message: 'Login successful',
      accessToken,
      refreshToken, // Trả về để controller set vào cookie
      expiresAt: accessExpiresAt.toISOString(),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
        avatarStorage: user.avatarUrl
          ? user.avatarUrl.includes('cloudinary.com')
            ? 'cloudinary'
            : 'local'
          : null,
        role: user.role,
        isVerified: user.isVerified,
        profileCompleted,
        profileCompletionSkipped: user.profileCompletionSkipped,
      },
    };
  }

  async verifySession(token: string) {
    try {
      // Verify JWT token
      const payload = this.jwtService.verify(token);

      // Find user from payload
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phoneNumber: true,
          role: true,
          isVerified: true,
          avatarUrl: true,
          profileCompletionSkipped: true,
          referral: true, // Include referral for UTM tracking
          isDeleted: true,
        },
      });

      if (!user) {
        throwError('UNAUTHORIZED', 'User does not exist');
      }

      // Check if user is deleted
      if (user.isDeleted) {
        throwError('UNAUTHORIZED', 'The account does not exist');
      }

      return {
        ...user,
        avatarStorage: user.avatarUrl
          ? user.avatarUrl.includes('cloudinary.com')
            ? 'cloudinary'
            : 'local'
          : null,
      };
    } catch (error) {
      if (
        error.name === 'JsonWebTokenError' ||
        error.name === 'TokenExpiredError'
      ) {
        throwError('TOKEN_EXPIRED', 'Token is invalid or has expired');
      }
      throw error;
    }
  }

  async updatePassword(userId: string, dto: UpdatePasswordDto) {
    const { currentPassword, newPassword, confirmPassword } = dto;

    if (newPassword !== confirmPassword) {
      throwError(
        'PASSWORD_MISMATCH',
        'New password confirmation does not match',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, password: true },
    });

    if (!user) throwError('USER_NOT_FOUND', 'User not found');
    if (!user.password)
      throwError('UNAUTHORIZED', 'User does not have a password set');

    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!isPasswordValid)
      throwError('INVALID_CREDENTIALS', 'Current password is incorrect');

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });

    return { message: 'Password updated successfully' };
  }

  async logout(refreshToken?: string, userIdFromAccessToken?: string) {
    let userId: string | undefined = userIdFromAccessToken;
    console.log(
      '[Logout Service] userIdFromAccessToken:',
      userIdFromAccessToken,
    );
    console.log('[Logout Service] refreshToken provided:', !!refreshToken);

    // Remove refresh token from database if refreshToken is provided
    if (refreshToken) {
      try {
        // Verify token to get user ID
        const payload = this.jwtService.verify(refreshToken, {
          secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        });
        // Use userId from refresh token if we don't have it from access token
        if (!userId) {
          userId = payload.sub;
          console.log('[Logout Service] UserId from refresh token:', userId);
        }
        if (userId) {
          await this.removeRefreshToken(userId);
        }
      } catch (error) {
        // Ignore errors when verifying token (token might be invalid/expired)
        console.log(
          '[Logout Service] Failed to verify refresh token:',
          error instanceof Error ? error.message : 'unknown error',
        );
      }
    }

    console.log('[Logout Service] Final userId to mark offline:', userId);

    // Mark user as offline (use userId from access token or refresh token)
    if (userId) {
      try {
        // Use require to avoid circular dependency and TypeScript module resolution issues
        // This is safe because AdminService is a static class with static methods
        const AdminServiceModule = require('../admin/admin.service');
        const AdminService = AdminServiceModule.AdminService;
        if (
          AdminService &&
          typeof AdminService.markUserOffline === 'function'
        ) {
          console.log(
            '[Logout Service] Calling markUserOffline for userId:',
            userId,
          );
          AdminService.markUserOffline(userId);
        } else {
          console.error(
            '[Logout Service] AdminService or markUserOffline not found',
          );
        }
      } catch (error) {
        // Don't fail logout if online tracking fails
        console.error('[Logout Service] Failed to mark user offline:', error);
      }
    } else {
      console.warn(
        '[Logout Service] No userId found from access token or refresh token. User may not be marked offline.',
      );
    }

    // Frontend will automatically delete token from localStorage
    return {
      message: 'Logout successful',
    };
  }

  async forgotPasswordRequest(dto: ForgotPasswordRequestDto) {
    const { email } = dto;

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throwError('EMAIL_NOT_FOUND', 'Email does not exist in the system');
    }

    // Only allow password reset if account is verified
    if (!user.isVerified) {
      throwError(
        'ACCOUNT_NOT_VERIFIED',
        'Account is not verified. Please verify your account first.',
      );
    }

    const normalizedEmail = this.normalizeEmail(email);
    const activeOtp = await this.getOtpState(normalizedEmail);

    if (activeOtp) {
      // Calculate remaining time in seconds
      const remainingSeconds = Math.floor(
        (new Date(activeOtp.expiresAt).getTime() - Date.now()) / 1000,
      );

      // Throw error with details in the exception
      throw new BadRequestException({
        success: false,
        error: {
          code: 'OTP_ALREADY_SENT',
          message: 'An OTP code has already been sent.',
          details: {
            otpExpiresAt: activeOtp.expiresAt,
            remainingSeconds,
          },
        },
      });
    }

    return {
      message: 'OTP code has been sent to your email. Please check your email.',
      otpExpiresAt: await this.createAndSendOtp(
        user.id,
        normalizedEmail,
        'reset-password',
      ),
    };
  }

  async forgotPasswordVerifyOtp(dto: ForgotPasswordVerifyOtpDto) {
    const { email, code } = dto;

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throwError('EMAIL_NOT_FOUND', 'Email does not exist in the system');
    }

    const normalizedEmail = this.normalizeEmail(email);
    const otp = await this.getOtpState(normalizedEmail);

    if (!otp || otp.purpose !== 'reset-password') {
      throwError('OTP_INVALID', 'OTP code is invalid or has expired');
    }

    if (otp.attempts >= 5) {
      throwError(
        'OTP_ATTEMPTS_EXCEEDED',
        'Maximum attempts exceeded. Please request a new OTP code.',
      );
    }

    if (otp.code !== code) {
      await this.saveOtpState({
        ...otp,
        attempts: otp.attempts + 1,
      });
      throwError('OTP_INVALID', 'OTP code is invalid or has expired');
    }

    await this.redisState.setJson(
      RedisKeys.otpVerified(normalizedEmail),
      { verifiedAt: new Date().toISOString(), userId: otp.userId, code },
      RedisTtl.OTP_VERIFY_WINDOW * 1000,
    );
    await this.redisState.del(RedisKeys.otpCode(normalizedEmail));
    await this.redisState.del(RedisKeys.otpThrottle(normalizedEmail));

    return {
      message: 'OTP verification successful. You can now reset your password.',
      verified: true,
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const { email, code, newPassword, confirmPassword } = dto;

    // Validate password match
    if (newPassword !== confirmPassword) {
      throwError('PASSWORD_MISMATCH', 'Password confirmation does not match');
    }

    // Find user by email
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throwError('EMAIL_NOT_FOUND', 'Email does not exist in the system');
    }

    const normalizedEmail = this.normalizeEmail(email);
    const verifiedOtp = await this.redisState.getJson<{
      verifiedAt: string;
      userId: string;
      code: string;
    }>(RedisKeys.otpVerified(normalizedEmail));

    if (!verifiedOtp || verifiedOtp.code !== code || verifiedOtp.userId !== user.id) {
      throwError(
        'OTP_INVALID',
        'OTP code has not been verified. Please verify OTP first.',
      );
    }

    // Check if OTP is not too old (max 30 minutes)
    const otpAge = Date.now() - new Date(verifiedOtp.verifiedAt).getTime();
    const maxAge = 30 * 60 * 1000; // 30 minutes
    if (otpAge > maxAge) {
      throwError(
        'OTP_EXPIRED',
        'OTP code has expired. Please request a new OTP code.',
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password
    await this.prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    await this.clearOtpState(normalizedEmail);

    return {
      message:
        'Password reset successful. You can now login with your new password.',
    };
  }

  private generateOtp(): string {
    // Generate 6-digit OTP code
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /**
   * Parse JWT expiration string (e.g., '30s', '15m', '1h', '7d') to milliseconds
   */
  private parseExpiresInToMs(expiresIn: string): number {
    const match = expiresIn.match(/^(\d+)([smhd])$/);
    if (!match) {
      // Default to 30 seconds if format is invalid
      return 30 * 1000;
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    switch (unit) {
      case 's':
        return value * 1000;
      case 'm':
        return value * 60 * 1000;
      case 'h':
        return value * 60 * 60 * 1000;
      case 'd':
        return value * 24 * 60 * 60 * 1000;
      default:
        return 30 * 1000;
    }
  }

  /**
   * Get access token TTL from config (single source of truth)
   */
  private getAccessTokenExpiresIn(): string {
    return this.config.get<string>('JWT_ACCESS_EXPIRES_IN') || '15m';
  }

  /**
   * Get refresh token TTL from config (single source of truth)
   */
  private getRefreshTokenExpiresIn(): string {
    return this.config.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d';
  }

  /**
   * Generate Access Token and Refresh Token
   */
  private async getTokens(payload: {
    sub: string;
    email: string;
    role: string;
  }) {
    const accessExpiresIn = this.getAccessTokenExpiresIn();
    const refreshExpiresIn = this.getRefreshTokenExpiresIn();

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>('JWT_ACCESS_SECRET'),
        expiresIn: accessExpiresIn as any,
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
        expiresIn: refreshExpiresIn as any,
      }),
    ]);

    // Thời gian hết hạn token (FE dùng) - sync với config
    const now = new Date();
    const accessExpiresAt = new Date(
      now.getTime() + this.parseExpiresInToMs(accessExpiresIn),
    );
    const refreshExpiresAt = new Date(
      now.getTime() + this.parseExpiresInToMs(refreshExpiresIn),
    );

    return {
      accessToken,
      refreshToken,
      accessExpiresAt,
      refreshExpiresAt,
    };
  }

  /**
   * Save hashed Refresh Token to database
   */
  private async saveRefreshToken(
    userId: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ) {
    const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        refreshTokenHash,
        refreshTokenExpiresAt: refreshExpiresAt,
      },
    });
  }

  /**
   * Remove Refresh Token (used in logout)
   */
  private async removeRefreshToken(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        refreshTokenHash: null,
        refreshTokenExpiresAt: null,
      },
    });
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshTokens(refreshToken: string) {
    try {
      // Verify refresh token
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET'),
      });

      // Find user from payload
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          role: true,
          refreshTokenHash: true,
          refreshTokenExpiresAt: true,
          isDeleted: true,
        },
      });

      if (!user) {
        throwError('UNAUTHORIZED', 'User does not exist');
      }

      // Check if user is deleted
      if (user.isDeleted) {
        throwError('UNAUTHORIZED', 'The account does not exist.');
      }

      // Check if refresh token exists in database
      if (!user.refreshTokenHash || !user.refreshTokenExpiresAt) {
        throwError('UNAUTHORIZED', 'Refresh token not found');
      }

      // Check if refresh token has expired
      if (new Date() > user.refreshTokenExpiresAt) {
        throwError('TOKEN_EXPIRED', 'Refresh token has expired');
      }

      // Verify refresh token hash matches stored hash
      const isTokenValid = await bcrypt.compare(
        refreshToken,
        user.refreshTokenHash,
      );
      if (!isTokenValid) {
        throwError('UNAUTHORIZED', 'Invalid refresh token');
      }

      // Generate new tokens
      if (!user.email) {
        throwError('UNAUTHORIZED', 'User email not found');
      }

      const tokenPayload = {
        sub: user.id,
        email: user.email,
        role: user.role,
      };

      const {
        accessToken,
        refreshToken: newRefreshToken,
        accessExpiresAt,
        refreshExpiresAt,
      } = await this.getTokens(tokenPayload);

      // Save new refresh token
      await this.saveRefreshToken(user.id, newRefreshToken, refreshExpiresAt);

      return {
        accessToken,
        expiresAt: accessExpiresAt.toISOString(),
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      if (
        error.name === 'JsonWebTokenError' ||
        error.name === 'TokenExpiredError'
      ) {
        throwError('TOKEN_EXPIRED', 'Refresh token is invalid or has expired');
      }
      throw error;
    }
  }
}
