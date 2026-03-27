import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import NodeCache from 'node-cache';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/resetPassword.dto';
import { SendOtpDto } from './dto/send-otp.dto';
import { VerifyOtpDto } from './dto/verifyOtp.dto';
import { OtpService } from './otp.service';

type JwtRequest = Request & { user: { sub: string } };

const pendingUserCache = new NodeCache({ stdTTL: 300 });

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  @Post('login')
  async login(@Body() payload: LoginDto) {
    return this.authService.login(payload);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@Headers('authorization') authHeader?: string) {
    const token = authHeader?.split(' ')[1];
    if (!token) {
      throw new BadRequestException('Token does not exist');
    }
    return this.authService.logout(token);
  }

  @Post('register')
  async register(@Body() payload: RegisterDto) {
    // Frontend flow: send OTP first, then register with mailOtp and receive access token.
    if (payload.mailOtp) {
      const verify = await this.otpService.verify(
        payload.email,
        payload.mailOtp,
      );
      if (!verify.ok) {
        if (verify.reason === 'blocked') {
          throw new BadRequestException(
            'Account is temporarily blocked for 1 hour.',
          );
        }
        if (verify.reason === 'expired') {
          throw new BadRequestException(
            'OTP expired. Please request a new one.',
          );
        }
        throw new BadRequestException('Invalid OTP.');
      }

      const createUserPayload = this.toCreateUserDto(payload);
      await this.authService.register(createUserPayload);
      return this.authService.login({
        usernameOrEmail: createUserPayload.email,
        password: createUserPayload.password,
      });
    }

    // Backward-compatible flow: validate and send OTP after caching registration payload.
    pendingUserCache.set(`pending_${payload.email}`, payload);
    await this.otpService.sendOtpToEmail(payload.email);
    return {
      message: 'Registration info is valid. OTP has been sent to your email.',
    };
  }

  @Post('send-otp')
  async sendOtp(@Body() payload: SendOtpDto) {
    await this.otpService.sendOtpToEmail(payload.email);
    return { message: 'OTP has been sent to your email' };
  }

  @Post('verify-otp')
  async verifyOtp(@Body() body: VerifyOtpDto) {
    const { email } = body;
    const otp = body.otp ?? body.mailOtp;
    if (!otp) {
      throw new BadRequestException('OTP is required.');
    }

    const pendingUser = pendingUserCache.get<RegisterDto>(`pending_${email}`);
    if (!pendingUser) {
      throw new BadRequestException('Registration session expired.');
    }

    const result = await this.otpService.verify(email, otp);
    if (!result.ok) {
      if (result.reason === 'blocked') {
        throw new BadRequestException(
          'Account is temporarily blocked for 1 hour.',
        );
      }
      if (result.reason === 'expired') {
        throw new BadRequestException('OTP expired. Please request a new one.');
      }
      throw new BadRequestException('Invalid OTP.');
    }

    const createUserPayload = this.toCreateUserDto(pendingUser);
    const newUser = await this.authService.register(createUserPayload);
    pendingUserCache.del(`pending_${email}`);

    return {
      message: 'OTP verified and account registered successfully.',
      user: newUser,
    };
  }

  @Post('forgot-password/request-otp')
  async requestForgotPasswordOtp(@Body() payload: SendOtpDto) {
    return this.authService.requestPasswordResetOtp(payload.email);
  }

  @Post('forgot-password/verify-otp')
  async verifyForgotPasswordOtp(@Body() payload: VerifyOtpDto) {
    const otp = payload.otp ?? payload.mailOtp;
    if (!otp) {
      throw new BadRequestException('OTP is required.');
    }

    return this.authService.verifyPasswordResetOtp(payload.email, otp);
  }

  @Post('forgot-password/reset')
  async resetPassword(@Body() payload: ResetPasswordDto) {
    const confirmPassword = payload.password ?? payload.newPassword;

    if (payload.resetToken) {
      return this.authService.resetPassword(
        payload.resetToken,
        payload.newPassword,
        confirmPassword,
      );
    }

    if (!payload.email) {
      throw new BadRequestException('Email or reset token is required.');
    }

    return this.authService.resetPasswordByEmail(
      payload.email,
      payload.newPassword,
      confirmPassword,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe(@Req() req: JwtRequest) {
    return this.authService.getMe(req.user.sub);
  }

  private toCreateUserDto(payload: RegisterDto): CreateUserDto {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const defaultName = normalizedEmail.split('@')[0];
    return {
      email: normalizedEmail,
      password: payload.password,
      username: payload.username?.trim() || normalizedEmail,
      displayName: payload.displayName?.trim() || defaultName,
      avatarUrl: payload.avatarUrl,
    };
  }
}
