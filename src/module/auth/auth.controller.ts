import { Get, Post , Controller, Body, ConflictException, UseGuards, Headers, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { OtpService } from './otp.service';
import { BadRequestException } from '@nestjs/common/exceptions';
import NodeCache from 'node-cache';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';

const pendingUserCache = new NodeCache({ stdTTL: 300 });

@Controller("auth")
export class AuthController {

    constructor (private readonly authService: AuthService,  
        private readonly otpService: OtpService) {}
    
    @Post("login")
    async login(@Body() payload: LoginDto) {
        return this.authService.login(payload);
    }

    @UseGuards(JwtAuthGuard)
    @Post("logout")
    async logout(@Headers('authorization') authHeader: string) {
        const token = authHeader?.split(' ')[1];
        
        if (!token) {
            throw new BadRequestException("Token không tồn tại");
        }
        return this.authService.logout(token);
    }
    
    @Post("register")
    async register(@Body() payload: RegisterDto) {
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
        
        const pendingUser = pendingUserCache.get<RegisterDto>(`pending_${email}`);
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

    @UseGuards(JwtAuthGuard)
    @Get("me")
    async getMe(@Req() req: any) {
        const userId = req.user.sub;
        return this.authService.getMe(userId);
    }
}
