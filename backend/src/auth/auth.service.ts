import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcryptjs';
import { Prisma } from '../generated/prisma/client.js';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { LoginDto } from './dto/login.dto';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto) {
    const name = registerDto.name.trim();
    const email = registerDto.email.trim().toLowerCase();
    const password = registerDto.password;

    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new BadRequestException('Password must not exceed 72 UTF-8 bytes');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    try {
      const user = await this.prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          createdAt: true,
        },
      });

      return {
        message: 'User registered successfully',
        user,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }

      throw error;
    }
  }

  async login(loginDto: LoginDto) {
    const email = loginDto.email.trim().toLowerCase();
    const password = loginDto.password;

    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    const refreshToken = await this.createRefreshToken(user.id);

    return {
      message: 'Login successful',
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      refreshExpiresIn: 604800,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  async refresh(refreshTokenDto: RefreshTokenDto) {
    const tokenHash = createHash('sha256')
      .update(refreshTokenDto.refreshToken)
      .digest('hex');

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Detect reuse of an already-revoked token.
    if (storedToken.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw new UnauthorizedException('Refresh token reuse detected');
    }

    const now = new Date();

    if (storedToken.expiresAt <= now) {
      throw new UnauthorizedException('Refresh token expired');
    }

    return this.prisma
      .$transaction(async (tx) => {
        // Atomically claim the token so concurrent requests cannot both rotate it.
        const claimedToken = await tx.refreshToken.updateMany({
          where: {
            id: storedToken.id,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          data: {
            revokedAt: now,
          },
        });

        if (claimedToken.count !== 1) {
          return { reuseDetected: true as const };
        }

        const user = await tx.user.findUnique({
          where: { id: storedToken.userId },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
          },
        });

        if (!user || !user.isActive) {
          return { inactiveUser: true as const };
        }

        const accessToken = await this.jwtService.signAsync({
          sub: user.id,
          email: user.email,
        });

        const newRefreshToken = await this.createRefreshToken(
          user.id,
          storedToken.familyId,
          tx,
        );

        return {
          reuseDetected: false as const,
          inactiveUser: false as const,
          accessToken,
          refreshToken: newRefreshToken,
          tokenType: 'Bearer',
          expiresIn: 900,
          refreshExpiresIn: 604800,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
          },
        };
      })
      .then(async (result) => {
        if (result.reuseDetected) {
          await this.prisma.refreshToken.updateMany({
            where: {
              familyId: storedToken.familyId,
              revokedAt: null,
            },
            data: { revokedAt: new Date() },
          });

          throw new UnauthorizedException('Refresh token reuse detected');
        }

        if (result.inactiveUser) {
          throw new UnauthorizedException('Invalid refresh token');
        }

        return result;
      });
  }

  async logout(refreshTokenDto: RefreshTokenDto) {
    const tokenHash = createHash('sha256')
      .update(refreshTokenDto.refreshToken)
      .digest('hex');

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (storedToken) {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: storedToken.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return {
      message: 'Logout successful',
    };
  }

  private async createRefreshToken(
    userId: string,
    familyId: string = randomUUID(),
    tx?: Prisma.TransactionClient,
  ) {
    const refreshToken = randomBytes(32).toString('base64url');

    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');

    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const client = tx ?? this.prisma;

    await client.refreshToken.create({
      data: {
        userId,
        tokenHash,
        familyId,
        expiresAt,
      },
    });

    return refreshToken;
  }
}
