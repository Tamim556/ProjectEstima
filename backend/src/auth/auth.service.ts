import { Injectable, Logger, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes, randomUUID } from 'crypto';
import { createTransport } from 'nodemailer';
import { PrismaService } from '../prisma/prisma.module';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

@Injectable()
export class AuthService {
  private logger = new Logger('Auth');
  // Verified against when the account is unknown, so response time does not reveal it.
  private dummyHash = argon2.hash(randomBytes(16).toString('hex'));

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findFirst({ where: { email: email.toLowerCase(), deletedAt: null } });
    const valid = await argon2.verify(user?.passwordHash ?? (await this.dummyHash), password);
    const locked = !!user?.lockedUntil && user.lockedUntil > new Date();
    if (!user || !user.isActive || locked || !valid) {
      if (user && !valid && !locked) {
        const failedLogins = user.failedLogins + 1;
        await this.prisma.user.update({
          where: { id: user.id },
          data:
            failedLogins >= MAX_FAILURES
              ? { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
              : { failedLogins },
        });
      }
      throw new UnauthorizedException('Invalid email or password');
    }
    await this.prisma.user.update({ where: { id: user.id }, data: { failedLogins: 0, lockedUntil: null } });
    return this.issue(user.id, randomUUID());
  }

  /** Rotates the refresh token. Reusing a rotated token revokes the whole family. */
  async refresh(token: string | undefined) {
    if (!token) throw new UnauthorizedException('No session');
    const row = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    if (!row) throw new UnauthorizedException('Invalid session');
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) {
      await this.revoke({ familyId: row.familyId });
      throw new UnauthorizedException('Session was reused and has been revoked');
    }
    if (row.expiresAt < new Date() || !row.user.isActive || row.user.deletedAt)
      throw new UnauthorizedException('Session expired');
    return this.issue(row.userId, row.familyId);
  }

  async logout(token: string | undefined) {
    if (!token) return;
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: sha256(token) } });
    if (row) await this.revoke({ familyId: row.familyId });
  }

  revoke(where: { familyId?: string; userId?: string }) {
    return this.prisma.refreshToken.updateMany({ where: { ...where, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async forgotPassword(email: string) {
    const user = await this.prisma.user.findFirst({
      where: { email: email.toLowerCase(), isActive: true, deletedAt: null },
    });
    if (!user) return;
    const token = randomBytes(32).toString('base64url');
    await this.prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) },
    });
    const link = `${this.config.get('APP_URL')}/reset-password?token=${token}`;
    const smtp = this.config.get<string>('SMTP_URL');
    if (smtp) {
      // Not awaited: delivery time must not reveal whether the account exists.
      createTransport(smtp)
        .sendMail({
          from: this.config.get('MAIL_FROM'),
          to: user.email,
          subject: 'Reset your ProjectEstima password',
          text: `Use this link within 30 minutes:\n${link}`,
        })
        .catch((e) => this.logger.error(`Reset mail failed: ${e.message}`));
    } else if (this.config.get('NODE_ENV') !== 'production') {
      this.logger.warn(`SMTP_URL not set. Password reset link: ${link}`);
    } else this.logger.error('SMTP_URL is not configured; reset mail was not sent');
  }

  async resetPassword(token: string, password: string) {
    const passwordHash = await argon2.hash(password);
    await this.prisma.$transaction(async (tx) => {
      const where = { tokenHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } };
      const row = await tx.passwordResetToken.findFirst({ where });
      const claimed = row && (await tx.passwordResetToken.updateMany({ where, data: { usedAt: new Date() } }));
      if (!row || !claimed?.count) throw new BadRequestException('Reset link is invalid or expired');
      await tx.user.update({ where: { id: row.userId }, data: { passwordHash, failedLogins: 0, lockedUntil: null } });
      await tx.refreshToken.updateMany({ where: { userId: row.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    });
  }

  private async issue(userId: string, familyId: string) {
    const days = Number(this.config.get('REFRESH_TTL_DAYS') ?? 7);
    const refreshToken = randomBytes(48).toString('base64url');
    const expiresAt = new Date(Date.now() + days * 86_400_000);
    await this.prisma.refreshToken.create({ data: { userId, familyId, tokenHash: sha256(refreshToken), expiresAt } });
    return { accessToken: await this.jwt.signAsync({ sub: userId }), refreshToken, expiresAt };
  }
}
