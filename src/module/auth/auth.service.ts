import {
  ClassSerializerInterceptor,
  Injectable,
  UnauthorizedException,
  UseInterceptors,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { JwtPayload } from 'jsonwebtoken';
import NodeCache from 'node-cache';
import { DataSource } from 'typeorm';
import { TokenBlacklistEntity } from '../../core/entities/token-black-list.entity';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { UserService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { OtpService } from './otp.service';

type PasswordResetTicket = {
  email: string;
};

const PASSWORD_RESET_TOKEN_TTL_SECONDS = 600;
const passwordResetCache = new NodeCache({
  stdTTL: PASSWORD_RESET_TOKEN_TTL_SECONDS,
  checkperiod: 60,
});

const verifiedEmailKey = (email: string) => `pwd-reset:verified:${email}`;

@Injectable()
@UseInterceptors(ClassSerializerInterceptor)
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
    private readonly otpService: OtpService,
  ) {}

  async login(payload: LoginDto) {
    const identifier = payload.usernameOrEmail ?? payload.username;
    if (!identifier) {
      throw new UnauthorizedException('Missing username or email');
    }

    const user = await this.userService.getUserForLogin(identifier);
    if (!user) {
      throw new UnauthorizedException('Account does not exist');
    }
    if (user.isBlock) {
      throw new UnauthorizedException('Account has been locked by admin');
    }

    const isPasswordValid = await bcrypt.compare(
      payload.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Incorrect password');
    }

    const payloadJwt = {
      sub: user.id,
      username: user.username,
      role: user.role,
      jti: randomUUID(),
    };
    const accessToken = await this.jwtService.signAsync(payloadJwt);
    const decoded = this.jwtService.decode(accessToken);
    const expiresIn =
      typeof decoded?.exp === 'number'
        ? decoded.exp - Math.floor(Date.now() / 1000)
        : 3600;

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn,
    };
  }

  async logout(token: string) {
    const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
    const blacklistedToken = blacklistRepo.create({ token });
    await blacklistRepo.save(blacklistedToken);
    return { message: 'Logged out successfully' };
  }

  async register(payload: CreateUserDto) {
    const newUser = await this.userService.createUser(payload);
    const { passwordHash, ...userWithoutPassword } = newUser;
    return userWithoutPassword;
  }

  async getMe(userId: string) {
    return this.userService.getMeProfileById(userId);
  }

  async requestPasswordResetOtp(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userService.getUserByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Email does not exist');
    }

    await this.otpService.sendOtpToEmail(normalizedEmail);
    return { message: 'OTP has been sent to your email' };
  }

  async verifyPasswordResetOtp(email: string, otp: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userService.getUserByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Email does not exist');
    }

    const verify = await this.otpService.verify(normalizedEmail, otp);
    if (!verify.ok) {
      if (verify.reason === 'blocked') {
        throw new UnauthorizedException(
          'Account is temporarily blocked due to many OTP failures',
        );
      }
      if (verify.reason === 'expired') {
        throw new UnauthorizedException('OTP has expired');
      }
      throw new UnauthorizedException('Invalid OTP');
    }

    const resetToken = randomUUID();
    passwordResetCache.set(`pwd-reset:${resetToken}`, {
      email: normalizedEmail,
    });
    passwordResetCache.set(verifiedEmailKey(normalizedEmail), true);

    return {
      message: 'OTP verified successfully',
      resetToken,
      expiresIn: PASSWORD_RESET_TOKEN_TTL_SECONDS,
    };
  }

  async resetPassword(
    resetToken: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    if (newPassword !== confirmPassword) {
      throw new UnauthorizedException('Confirm password does not match');
    }

    const isUuidToken =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        resetToken,
      );
    if (!isUuidToken) {
      throw new UnauthorizedException('Invalid reset token');
    }

    const ticketKey = `pwd-reset:${resetToken}`;
    const ticket = passwordResetCache.get<PasswordResetTicket>(ticketKey);
    if (!ticket) {
      throw new UnauthorizedException(
        'Reset session is invalid or expired. Verify OTP again',
      );
    }

    const user = await this.userService.getUserByEmail(ticket.email);
    if (!user) {
      throw new UnauthorizedException('Email does not exist');
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userService.updateUser(user.id, {
      passwordHash: hashedPassword,
    });
    passwordResetCache.del(ticketKey);
    passwordResetCache.del(verifiedEmailKey(ticket.email));
    return { message: 'Password updated successfully' };
  }

  async resetPasswordByEmail(
    email: string,
    newPassword: string,
    confirmPassword: string,
    otp?: string,
  ) {
    if (newPassword !== confirmPassword) {
      throw new UnauthorizedException('Confirm password does not match');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.userService.getUserByEmail(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Email does not exist');
    }

    const isVerifiedByPreviousStep = passwordResetCache.get<boolean>(
      verifiedEmailKey(normalizedEmail),
    );

    if (!isVerifiedByPreviousStep) {
      if (!otp) {
        throw new UnauthorizedException('Invalid OTP');
      }

      const verify = await this.otpService.verify(normalizedEmail, otp);
      if (!verify.ok) {
        if (verify.reason === 'blocked') {
          throw new UnauthorizedException(
            'Account is temporarily blocked due to many OTP failures',
          );
        }
        if (verify.reason === 'expired') {
          throw new UnauthorizedException('OTP has expired');
        }
        throw new UnauthorizedException('Invalid OTP');
      }
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userService.updateUser(user.id, {
      passwordHash: hashedPassword,
    });
    passwordResetCache.del(verifiedEmailKey(normalizedEmail));

    return { message: 'Password updated successfully' };
  }
}
