import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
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
});
