import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard';
import { PrismaService } from '../../../prisma/prisma.service';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  const mockJwtService = {
    verifyAsync: jest.fn(),
  };

  const mockPrismaService = {
    user: {
      findUnique: jest.fn(),
    },
  };

  const mockRequest = {
    headers: {
      authorization: '',
    },
    user: undefined,
  };

  const mockExecutionContext = {
    switchToHttp: () => ({
      getRequest: () => mockRequest,
    }),
  } as unknown as ExecutionContext;

  mockPrismaService.user.findUnique.mockReset();

  beforeEach(async () => {
    jest.clearAllMocks();

    mockRequest.headers.authorization = '';
    mockRequest.user = undefined;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        JwtAuthGuard,
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should reject requests without an authorization header', async () => {
    mockRequest.headers.authorization = '';

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(mockJwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('should reject requests without Bearer authentication', async () => {
    mockRequest.headers.authorization = 'Basic some-token';

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(mockJwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it('should reject invalid tokens', async () => {
    mockRequest.headers.authorization = 'Bearer invalid-token';
    mockJwtService.verifyAsync.mockRejectedValue(new Error('Invalid token'));

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should reject expired tokens', async () => {
    mockRequest.headers.authorization = 'Bearer expired-token';
    mockJwtService.verifyAsync.mockRejectedValue(new Error('Token expired'));

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should attach the authenticated user and allow valid tokens', async () => {
    mockRequest.headers.authorization = 'Bearer valid-token';

    mockJwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      email: 'admin@opspilot.local',
    });

    mockPrismaService.user.findUnique.mockResolvedValue({
      id: 'user-123',
      email: 'admin@opspilot.local',
      isActive: true,
    });

    const result = await guard.canActivate(mockExecutionContext);

    expect(result).toBe(true);
    expect(mockRequest.user).toEqual({
      id: 'user-123',
      email: 'admin@opspilot.local',
    });
  });

  it('should reject tokens with an invalid payload', async () => {
    mockRequest.headers.authorization = 'Bearer malformed-token';

    mockJwtService.verifyAsync.mockResolvedValue({
      sub: 123,
      email: 'admin@opspilot.local',
    });

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );
  });
  it('should reject inactive users', async () => {
    mockRequest.headers.authorization = 'Bearer valid-token';

    mockJwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      email: 'admin@opspilot.local',
    });

    mockPrismaService.user.findUnique.mockResolvedValue({
      id: 'user-123',
      email: 'admin@opspilot.local',
      isActive: false,
    });

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should reject users who no longer exist', async () => {
    mockRequest.headers.authorization = 'Bearer valid-token';

    mockJwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      email: 'admin@opspilot.local',
    });

    mockPrismaService.user.findUnique.mockResolvedValue(null);

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('should reject tokens with an email that does not match the database', async () => {
    mockRequest.headers.authorization = 'Bearer valid-token';

    mockJwtService.verifyAsync.mockResolvedValue({
      sub: 'user-123',
      email: 'wrong@opspilot.local',
    });

    mockPrismaService.user.findUnique.mockResolvedValue({
      id: 'user-123',
      email: 'admin@opspilot.local',
      isActive: true,
    });

    await expect(guard.canActivate(mockExecutionContext)).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
