import { Post , Controller, Body, Injectable, ConflictException } from '@nestjs/common';
import { AuthService } from '../services/authService';
import { CreateUserDto } from 'src/dtos/userDTO';
import { EmailService } from '../services/emailService';
import { OtpService } from '../services/otpService';
import { BadRequestException } from '@nestjs/common/exceptions';
import NodeCache from 'node-cache';


const pendingUserCache = new NodeCache({ stdTTL: 300 });

@Controller("auth")
export class AuthController {

    constructor (private readonly authService: AuthService,  
        private readonly otpService: OtpService) {}
    
    @Post("register")
    async register(@Body() payload: CreateUserDto) {
        pendingUserCache.set(`pending_${payload.email}`, payload);

        try {
            await this.otpService.sendOtpToEmail(payload.email);
            return {
                message: "Thông tin hợp lệ. Đã gửi OTP đến email, vui lòng xác thực.",
            };
        } catch (err) {
            throw new ConflictException(err.message || "Không thể gửi OTP lúc này");
        }
    }

    @Post("send-otp")
    async sendOtp(@Body("email") email: string) {
        try{
            await this.otpService.sendOtpToEmail(email);
            return { message: "OTP đã được gửi đến email" };
        }
        catch (err) {
            throw new ConflictException(err.message || "Không thể gửi OTP");
        }
    };

    @Post("verify-otp")
    async verifyOtp(@Body() body: { email: string; otp: string }) {
        const { email, otp } = body;
        
        const pendingUser = pendingUserCache.get<CreateUserDto>(`pending_${email}`);
        if (!pendingUser) {
             throw new BadRequestException("Phiên đăng ký đã hết hạn.");
        }

        // 2. Xác thực mã OTP
        const result = await this.otpService.verify(email, otp);
        
        if (!result.ok) {
            if (result.reason === 'blocked') {
                throw new BadRequestException("Tài khoản bị tạm khóa 1 tiếng do nhập sai quá nhiều lần.");
            }
            if (result.reason === 'expired') {
                throw new BadRequestException("Mã OTP đã hết hạn. Vui lòng xin cấp mã mới.");
            }
            throw new BadRequestException("OTP không hợp lệ. Vui lòng kiểm tra lại.");
        }
        const newUser = await this.authService.register(pendingUser);

        pendingUserCache.del(`pending_${email}`);

        return { 
            message: "Xác thực OTP và Đăng ký tài khoản thành công!",
            user: newUser
        };
    }

}