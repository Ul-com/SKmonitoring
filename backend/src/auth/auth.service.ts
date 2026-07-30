import { randomBytes, createHash } from 'node:crypto';
import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import ms from 'ms';
import { PrismaService } from '@/database/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { JwtPayload } from './types/jwt-payload.type';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: Date;
}

interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

const REFRESH_TOKEN_BYTES = 48;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async issueTokenPair(userId: string, email: string, meta: RequestMeta): Promise<TokenPair> {
    const payload: JwtPayload = { sub: userId, email };
    const accessToken = this.jwt.sign(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiresIn'),
    });

    const refreshToken = randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
    const refreshTtl = this.config.get<string>('jwt.refreshExpiresIn') ?? '7d';
    const refreshTokenExpiresAt = new Date(Date.now() + ms(refreshTtl));

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: refreshTokenExpiresAt,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
    });

    return { accessToken, refreshToken, refreshTokenExpiresAt };
  }

  /**
   * Публичная регистрация закрыта (invite-only): доступна только для создания самого
   * первого пользователя системы при первоначальной настройке. После этого новых
   * пользователей заводит только администратор через POST /users.
   */
  async register(dto: RegisterDto) {
    const isFirstUser = (await this.prisma.user.count()) === 0;
    if (!isFirstUser) {
      throw new ForbiddenException(
        'Публичная регистрация отключена. Обратитесь к администратору системы для создания учётной записи.',
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        fullName: dto.fullName,
        isSuperAdmin: true,
      },
    });

    return { id: user.id, email: user.email, fullName: user.fullName, isSuperAdmin: user.isSuperAdmin };
  }

  async validateCredentials(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    return user;
  }

  async login(dto: LoginDto, meta: RequestMeta) {
    const user = await this.validateCredentials(dto);
    const tokens = await this.issueTokenPair(user.id, user.email, meta);
    return { user: { id: user.id, email: user.email, fullName: user.fullName }, ...tokens };
  }

  async refresh(rawRefreshToken: string, meta: RequestMeta) {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh-токен недействителен');
    }

    const tokens = await this.issueTokenPair(stored.user.id, stored.user.email, meta);

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date(), replacedBy: tokens.refreshToken.slice(0, 16) },
    });

    return { user: { id: stored.user.id, email: stored.user.email, fullName: stored.user.fullName }, ...tokens };
  }

  async logout(rawRefreshToken: string) {
    const tokenHash = this.hashToken(rawRefreshToken);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
