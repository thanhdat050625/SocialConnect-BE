import { UserService } from '../users/users.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { Injectable, UseInterceptors, ClassSerializerInterceptor, UnauthorizedException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { TokenBlacklistEntity } from '../../core/entities/token-black-list.entity';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { JwtPayload } from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { OtpService } from './otp.service'; 
import NodeCache from 'node-cache';

type PasswordResetTicket = {
    email: string;
};

const PASSWORD_RESET_TOKEN_TTL_SECONDS = 600;
const passwordResetCache = new NodeCache({
    stdTTL: PASSWORD_RESET_TOKEN_TTL_SECONDS,
    checkperiod: 60,
});

@Injectable()
@UseInterceptors(ClassSerializerInterceptor)
export class AuthService {
    constructor (private readonly userService: UserService,
        private readonly jwtService: JwtService,
        private readonly dataSource: DataSource,
        private readonly otpService: OtpService
    ) {}

    async login(payload: LoginDto) {
        const identifier = payload.usernameOrEmail ?? payload.username;
        if (!identifier) {
            throw new UnauthorizedException('Missing username or email');
        }

        const user = await this.userService.getUserForLogin(identifier);
        
        if (!user) {
            throw new UnauthorizedException('Tài khoản không tồn tại');
        }

        const isPasswordValid = await bcrypt.compare(payload.password, user.passwordHash);
        if (!isPasswordValid) {
            throw new UnauthorizedException('Sai mật khẩu');
        }

        const payloadJwt = { sub: user.id, username: user.username, role: user.role, jti: randomUUID() };
        const accessToken = await this.jwtService.signAsync(payloadJwt);
        
        // Decode to get exp
        const decoded = this.jwtService.decode(accessToken) as JwtPayload | null;
        const expiresIn =
          typeof decoded?.exp === 'number'
            ? decoded.exp - Math.floor(Date.now() / 1000)
            : 3600;

        return {
            accessToken: accessToken,
            tokenType: 'Bearer',
            expiresIn: expiresIn
        };
    }

    async logout(token: string) {
        const blacklistRepo = this.dataSource.getRepository(TokenBlacklistEntity);
        const blacklistedToken = blacklistRepo.create({ token });
        await blacklistRepo.save(blacklistedToken);
        
        return { message: 'Đăng xuất thành công' };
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
            throw new UnauthorizedException('Email không tồn tại');
        }

        await this.otpService.sendOtpToEmail(normalizedEmail);
        return { message: 'OTP đã được gửi đến email của bạn' };
    }

    async verifyPasswordResetOtp(email: string, otp: string) {
        const normalizedEmail = email.trim().toLowerCase();
        const user = await this.userService.getUserByEmail(normalizedEmail);
        if (!user) {
            throw new UnauthorizedException('Email không tồn tại');
        }

        const verify = await this.otpService.verify(normalizedEmail, otp);
        if (!verify.ok) {
            if (verify.reason === 'blocked') {
                throw new UnauthorizedException('Tài khoản tạm thời bị khóa do nhập sai OTP nhiều lần');
            }
            if (verify.reason === 'expired') {
                throw new UnauthorizedException('OTP đã hết hạn');
            }
            throw new UnauthorizedException('OTP không hợp lệ');
        }

        const resetToken = randomUUID();
        passwordResetCache.set(`pwd-reset:${resetToken}`, { email: normalizedEmail });
        return {
            message: 'Xác thực OTP thành công',
            resetToken,
            expiresIn: PASSWORD_RESET_TOKEN_TTL_SECONDS,
        };
    }

    async resetPassword(resetToken: string, newPassword: string, confirmPassword: string) {
        if (newPassword !== confirmPassword) {
            throw new UnauthorizedException('Mật khẩu xác nhận không khớp');
        }

        const isUuidToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(resetToken);
        if (!isUuidToken) {
            throw new UnauthorizedException('Reset token không hợp lệ');
        }

        const ticketKey = `pwd-reset:${resetToken}`;
        const ticket = passwordResetCache.get<PasswordResetTicket>(ticketKey);
        if (!ticket) {
            throw new UnauthorizedException('Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng xác thực OTP lại');
        }

        const user = await this.userService.getUserByEmail(ticket.email);
        if (!user) {
            throw new UnauthorizedException('Email không tồn tại');
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await this.userService.updateUser(user.id, { passwordHash: hashedPassword });
        passwordResetCache.del(ticketKey);
        return { message: 'Mật khẩu đã được cập nhật' };
    }
}
