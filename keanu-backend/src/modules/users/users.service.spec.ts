import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../../common/services/prisma.service';
import { ConfigService } from '@nestjs/config';
import { CloudinaryService } from '../../common/cloudinary/cloudinary.service';
import { GHLContactService } from '../integrations/ghl/ghl-contact.service';
import { NotFoundException, ConflictException, InternalServerErrorException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: PrismaService;
  let cloudinary: CloudinaryService;
  let ghlContact: GHLContactService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'CLOUDINARY_CLOUD_NAME') return 'test-cloud';
      if (key === 'CLOUDINARY_API_KEY') return 'test-key';
      if (key === 'CLOUDINARY_API_SECRET') return 'test-secret';
      return null;
    }),
  };

  const mockCloudinaryService = {
    uploadImage: jest.fn(),
    deleteImage: jest.fn(),
  };

  const mockGHLContactService = {
    upsertContactFromUser: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: CloudinaryService, useValue: mockCloudinaryService },
        { provide: GHLContactService, useValue: mockGHLContactService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prisma = module.get<PrismaService>(PrismaService);
    cloudinary = module.get<CloudinaryService>(CloudinaryService);
    ghlContact = module.get<GHLContactService>(GHLContactService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getProfile', () => {
    it('throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      await expect(service.getProfile('user-id')).rejects.toThrow(NotFoundException);
    });

    it('return user with cloudinary avatarStorage', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1', avatarUrl: 'https://res.cloudinary.com/test/image.jpg' });
      const result = await service.getProfile('1');
      expect(result.avatarStorage).toBe('cloudinary');
    });

    it('return user with local avatarStorage', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1', avatarUrl: '/uploads/avatars/1/test.jpg' });
      const result = await service.getProfile('1');
      expect(result.avatarStorage).toBe('local');
    });

    it('return user with null avatarStorage', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1', avatarUrl: null });
      const result = await service.getProfile('1');
      expect(result.avatarStorage).toBeNull();
    });
  });

  describe('updateProfile', () => {
    it('throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      await expect(service.updateProfile('1', {})).rejects.toThrow(NotFoundException);
    });

    it('throw ConflictException if email in use', async () => {
      mockPrismaService.user.findUnique
        .mockResolvedValueOnce({ id: '1', email: 'old@test.com' })
        .mockResolvedValueOnce({ id: '2', email: 'new@test.com' });
      await expect(service.updateProfile('1', { email: 'new@test.com' })).rejects.toThrow(ConflictException);
    });

    it('throw ConflictException if phone in use', async () => {
      mockPrismaService.user.findUnique
        .mockResolvedValueOnce({ id: '1', phoneNumber: '123' })
        .mockResolvedValueOnce({ id: '2', phoneNumber: '456' });
      await expect(service.updateProfile('1', { phoneNumber: '456' })).rejects.toThrow(ConflictException);
    });

    it('throw ConflictException if DOB in future', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1' });
      const futureDate = new Date();
      futureDate.setFullYear(futureDate.getFullYear() + 1);
      await expect(service.updateProfile('1', { dateOfBirth: futureDate.toISOString() })).rejects.toThrow(ConflictException);
    });

    it('throw ConflictException if DOB makes user under 18', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1' });
      const under18Date = new Date();
      under18Date.setFullYear(under18Date.getFullYear() - 17);
      await expect(service.updateProfile('1', { dateOfBirth: under18Date.toISOString() })).rejects.toThrow(ConflictException);
    });

    it('update profile successfully with basic fields and GHL upsert', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1', email: 'test@test.com' });
      const validDob = new Date();
      validDob.setFullYear(validDob.getFullYear() - 20);
      
      const updatedUser = { id: '1', email: 'test@test.com', firstName: 'John', dateOfBirth: validDob };
      mockPrismaService.user.update.mockResolvedValue(updatedUser);
      mockGHLContactService.upsertContactFromUser.mockResolvedValue(undefined);

      const result = await service.updateProfile('1', { firstName: 'John', dateOfBirth: validDob.toISOString() });
      expect(prisma.user.update).toHaveBeenCalled();
      expect(ghlContact.upsertContactFromUser).toHaveBeenCalledWith('1', expect.any(Object), undefined);
      expect(result.firstName).toBe('John');
    });

    it('upload avatar file with cloudinary and delete old cloudinary avatar', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1', avatarUrl: 'https://res.cloudinary.com/test/keanu/old.jpg' });
      mockCloudinaryService.uploadImage.mockResolvedValue({ secure_url: 'https://res.cloudinary.com/test/keanu/new.jpg' });
      mockPrismaService.user.update.mockResolvedValue({ id: '1', avatarUrl: 'https://res.cloudinary.com/test/keanu/new.jpg' });
      
      const file = { buffer: Buffer.from('test'), originalname: 'test.jpg' } as Express.Multer.File;
      
      const result = await service.updateProfile('1', {}, file);
      
      expect(cloudinary.uploadImage).toHaveBeenCalledWith(file, 'avatars');
      expect(cloudinary.deleteImage).toHaveBeenCalledWith('keanu/old');
      expect(result.avatarStorage).toBe('cloudinary');
    });
  });

  describe('uploadAvatar', () => {
    it('throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      const file = {} as Express.Multer.File;
      await expect(service.uploadAvatar('1', file)).rejects.toThrow(NotFoundException);
    });

    it('upload successfully and return user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1', avatarUrl: 'https://res.cloudinary.com/test/keanu/old.jpg' });
      mockCloudinaryService.uploadImage.mockResolvedValue({ secure_url: 'https://res.cloudinary.com/test/keanu/new.jpg' });
      mockPrismaService.user.update.mockResolvedValue({ id: '1', avatarUrl: 'https://res.cloudinary.com/test/keanu/new.jpg' });
      
      const file = { buffer: Buffer.from('test'), originalname: 'test.jpg' } as Express.Multer.File;
      const result = await service.uploadAvatar('1', file);
      
      expect(cloudinary.uploadImage).toHaveBeenCalled();
      expect(cloudinary.deleteImage).toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: '1' }, data: { avatarUrl: 'https://res.cloudinary.com/test/keanu/new.jpg' }, select: expect.any(Object) });
      expect(result.avatarStorage).toBe('cloudinary');
    });
  });

  describe('skipProfileCompletion', () => {
    it('throw NotFoundException if user not found', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);
      await expect(service.skipProfileCompletion('1')).rejects.toThrow(NotFoundException);
    });

    it('update profileCompletionSkipped to true', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({ id: '1' });
      mockPrismaService.user.update.mockResolvedValue({ id: '1', profileCompletionSkipped: true });
      
      const result = await service.skipProfileCompletion('1');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: '1' },
        data: { profileCompletionSkipped: true },
        select: expect.any(Object),
      });
      expect(result.profileCompletionSkipped).toBe(true);
    });
  });
});
