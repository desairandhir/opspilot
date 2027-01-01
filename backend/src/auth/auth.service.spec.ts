import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import { JwtService } from '@nestjs/jwt';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    refreshToken: {
      create: jest.fn(),
      findUnique: jest.fn(),
      updateMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('register', () => {
    const registerDto = {
      name: 'Randhir',
      email: 'RANDHIR@example.com',
      password: 'password123',
    };

    it('should register a new user successfully', async () => {
      const createdUser = {
        id: 'user-123',
        name: 'Randhir',
        email: 'randhir@example.com',
        isActive: true,
        createdAt: new Date(),
      };

      mockPrismaService.user.findUnique.mockResolvedValue(null);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');

      mockPrismaService.user.create.mockResolvedValue(createdUser);

      const result = await service.register(registerDto);

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'randhir@example.com' },
      });

      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 12);

      expect(mockPrismaService.user.create).toHaveBeenCalledWith({
        data: {
          name: 'Randhir',
          email: 'randhir@example.com',
          passwordHash: 'hashed-password',
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
        },
      });

      expect(result.user).toEqual(createdUser);
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('should reject an already registered email', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        id: 'existing-user',
        email: 'randhir@example.com',
      });

      await expect(service.register(registerDto)).rejects.toThrow(
        ConflictException,
      );

      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(mockPrismaService.user.create).not.toHaveBeenCalled();
    });

    it('should reject passwords exceeding 72 UTF-8 bytes', async () => {
      const invalidDto = {
        ...registerDto,
        password: 'a'.repeat(73),
      };

      await expect(service.register(invalidDto)).rejects.toThrow(
        BadRequestException,
      );

      expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
      expect(mockPrismaService.user.create).not.toHaveBeenCalled();
    });

    it('should reject a duplicate email caused by a database race condition', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');

      const duplicateError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        {
          code: 'P2002',
          clientVersion: '7.10.1',
        },
      );

      mockPrismaService.user.create.mockRejectedValue(duplicateError);

      await expect(service.register(registerDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });
  describe('login', () => {
    const user = {
      id: 'user-123',
      name: 'OpsPilot Admin',
      email: 'admin@opspilot.local',
      isActive: true,
      passwordHash: 'hashed-password',
    };

    it('should login successfully and return an access token', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      mockJwtService.signAsync.mockResolvedValue('test.jwt.token');

      mockPrismaService.refreshToken.create.mockResolvedValue({
        id: 'refresh-token-123',
      });

      const result = await service.login({
        email: ' ADMIN@OPSPILOT.LOCAL ',
        password: 'OpsPilot@2027',
      });

      expect(mockPrismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'admin@opspilot.local' },
      });

      expect(bcrypt.compare).toHaveBeenCalledWith(
        'OpsPilot@2027',
        'hashed-password',
      );

      expect(mockJwtService.signAsync).toHaveBeenCalledWith({
        sub: user.id,
        email: user.email,
      });

      expect(result.accessToken).toBe('test.jwt.token');
      expect(result.refreshToken).toBeDefined();
      expect(result.tokenType).toBe('Bearer');
      expect(result.expiresIn).toBe(900);
      expect(result.refreshExpiresIn).toBe(604800);

      expect(result.user).toEqual({
        id: user.id,
        name: user.name,
        email: user.email,
      });

      expect(result.user).not.toHaveProperty('passwordHash');

      expect(mockPrismaService.refreshToken.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: user.id,
            tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
            familyId: expect.any(String),
            expiresAt: expect.any(Date),
          }),
        }),
      );
    });

    it('should reject an incorrect password', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(user);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({
          email: user.email,
          password: 'WrongPassword123',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockJwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should reject an unknown email', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({
          email: 'unknown@example.com',
          password: 'SomePassword123',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('should reject an inactive user', async () => {
      mockPrismaService.user.findUnique.mockResolvedValue({
        ...user,
        isActive: false,
      });

      await expect(
        service.login({
          email: user.email,
          password: 'OpsPilot@2027',
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('should reject passwords exceeding 72 UTF-8 bytes', async () => {
      const longPassword = 'é'.repeat(37);

      await expect(
        service.login({
          email: user.email,
          password: longPassword,
        }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPrismaService.user.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    const refreshToken = 'test-refresh-token';

    it('should reject an unknown refresh token', async () => {
      mockPrismaService.refreshToken.findUnique.mockResolvedValue(null);

      await expect(service.refresh({ refreshToken })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('should reject an expired refresh token', async () => {
      mockPrismaService.refreshToken.findUnique.mockResolvedValue({
        id: 'token-123',
        userId: 'user-123',
        familyId: 'family-123',
        expiresAt: new Date(Date.now() - 1000),
        revokedAt: null,
      });

      await expect(service.refresh({ refreshToken })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('should rotate the refresh token successfully', async () => {
      const storedToken = {
        id: 'old-token-id',
        userId: 'user-123',
        familyId: 'family-123',
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
      };

      const user = {
        id: 'user-123',
        name: 'Randhir',
        email: 'randhir@example.com',
        isActive: true,
      };

      mockPrismaService.refreshToken.findUnique.mockResolvedValue(storedToken);

      mockPrismaService.$transaction.mockImplementation(async (callback) => {
        const tx = {
          refreshToken: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            create: jest.fn().mockResolvedValue({ id: 'new-token-id' }),
          },
          user: {
            findUnique: jest.fn().mockResolvedValue(user),
          },
        };

        return callback(tx);
      });

      mockJwtService.signAsync.mockResolvedValue('new.access.token');

      const result = await service.refresh({
        refreshToken: 'test-refresh-token',
      });

      expect(result).toMatchObject({
        accessToken: 'new.access.token',
        tokenType: 'Bearer',
        expiresIn: 900,
        refreshExpiresIn: 604800,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
      });

      expect(result.refreshToken).toBeDefined();

      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('should revoke the token family when a revoked token is reused', async () => {
      mockPrismaService.refreshToken.findUnique.mockResolvedValue({
        id: 'token-123',
        userId: 'user-123',
        familyId: 'family-123',
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: new Date(),
      });

      mockPrismaService.refreshToken.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(service.refresh({ refreshToken })).rejects.toThrow(
        UnauthorizedException,
      );

      expect(mockPrismaService.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          familyId: 'family-123',
          revokedAt: null,
        },
        data: {
          revokedAt: expect.any(Date),
        },
      });
    });

    it('should reject a concurrent refresh when the token is already claimed', async () => {
      mockPrismaService.refreshToken.findUnique.mockResolvedValue({
        id: 'old-token-id',
        userId: 'user-123',
        familyId: 'family-123',
        expiresAt: new Date(Date.now() + 86400000),
        revokedAt: null,
      });

      mockPrismaService.$transaction.mockImplementation(async (callback) => {
        const tx = {
          refreshToken: {
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            create: jest.fn(),
          },
          user: {
            findUnique: jest.fn(),
          },
        };

        return callback(tx);
      });

      mockPrismaService.refreshToken.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(
        service.refresh({ refreshToken: 'test-refresh-token' }),
      ).rejects.toThrow(UnauthorizedException);

      expect(mockPrismaService.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          familyId: 'family-123',
          revokedAt: null,
        },
        data: {
          revokedAt: expect.any(Date),
        },
      });
    });
  });

  describe('logout', () => {
    it('should revoke all active tokens in the token family', async () => {
      mockPrismaService.refreshToken.findUnique.mockResolvedValue({
        id: 'token-123',
        userId: 'user-123',
        familyId: 'family-123',
      });

      mockPrismaService.refreshToken.updateMany.mockResolvedValue({
        count: 2,
      });

      const result = await service.logout({
        refreshToken: 'test-refresh-token',
      });

      expect(mockPrismaService.refreshToken.findUnique).toHaveBeenCalledWith({
        where: {
          tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        },
      });

      expect(mockPrismaService.refreshToken.updateMany).toHaveBeenCalledWith({
        where: {
          familyId: 'family-123',
          revokedAt: null,
        },
        data: {
          revokedAt: expect.any(Date),
        },
      });

      expect(result).toEqual({
        message: 'Logout successful',
      });
    });

    it('should succeed when the refresh token does not exist', async () => {
      mockPrismaService.refreshToken.findUnique.mockResolvedValue(null);

      const result = await service.logout({
        refreshToken: 'unknown-refresh-token',
      });

      expect(mockPrismaService.refreshToken.updateMany).not.toHaveBeenCalled();

      expect(result).toEqual({
        message: 'Logout successful',
      });
    });
  });
});
