import { Body, Controller, Post } from '@nestjs/common';
import { OtpService } from './otp.service';
import { SendOtpDto } from './dto/send-otp.dto';

@Controller()
export class AuthPublicController {
  constructor(private readonly otpService: OtpService) {}

  @Post('send-otp')
  async sendOtp(@Body() payload: SendOtpDto) {
    await this.otpService.sendOtpToEmail(payload.email);
    return { message: 'OTP has been sent to your email' };
  }
}
