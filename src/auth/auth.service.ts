import {
  BadRequestException,
  Logger,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import * as nodemailer from 'nodemailer';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  private readonly mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Your account is disabled');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      access_token: accessToken,
      token_type: 'Bearer',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions: await this.usersService.permissionsForRole(user.role),
      },
    };
  }

  async changePassword(email: string, dto: ChangePasswordDto) {
    const user = await this.usersService.findByEmailWithPassword(email);

    if (!user || !(await bcrypt.compare(dto.currentPassword, user.password))) {
      throw new BadRequestException('Current password is incorrect');
    }

    await this.usersService.updatePassword(
      user.id,
      await bcrypt.hash(dto.newPassword, 10),
    );

    return { message: 'Password updated successfully' };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    // Same reply whether or not the email exists, so accounts can't be probed.
    const response = {
      message: 'If that email is registered, a reset link has been sent.',
    };

    const user = await this.usersService.findByEmail(dto.email);

    if (!user || !user.isActive) {
      return response;
    }

    const token = randomBytes(32).toString('hex');

    await this.usersService.setResetToken(
      user.id,
      hashToken(token),
      new Date(Date.now() + RESET_TOKEN_TTL_MS),
    );

    // FRONTEND_URL is the CORS origin and can be "*", so links need their own setting.
    const dashboardUrl = process.env.DASHBOARD_URL || process.env.FRONTEND_URL;
    const link = `${dashboardUrl}/signin/${dto.outletSlug}/reset-password?token=${token}`;

    try {
      await this.mailer.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: user.email,
        subject: 'Reset your dashboard password',
        text: `Open this link to set a new password (valid for 1 hour):\n\n${link}\n\nIf you did not ask for this, ignore this email.`,
        html: `<p>Open this link to set a new password (valid for 1 hour):</p><p><a href="${link}">Reset password</a></p><p>If you did not ask for this, ignore this email.</p>`,
      });
    } catch (error) {
      this.logger.error('Failed to send password reset email', error);
      throw new InternalServerErrorException(
        'Could not send the reset email. Please try again later.',
      );
    }

    return response;
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.usersService.findByValidResetToken(
      hashToken(dto.token),
    );

    if (!user) {
      throw new BadRequestException(
        'This reset link is invalid or has expired',
      );
    }

    await this.usersService.updatePassword(
      user.id,
      await bcrypt.hash(dto.newPassword, 10),
    );

    return { message: 'Password has been reset. You can now sign in.' };
  }
}
