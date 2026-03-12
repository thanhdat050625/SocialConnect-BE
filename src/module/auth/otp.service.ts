import { Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'crypto';
import { EmailService } from '../email/email.service';
import NodeCache from 'node-cache';
@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly ttlSeconds = 300; // 5 phút
  private readonly rateLimitWindow = 60 * 60; // 1 giờ
  private readonly rateLimitMax = 5; // Tối đa 5 lần gửi
  private readonly maxVerifyAttempts = 5; // Tối đa 5 lần nhập sai

  private cache = new NodeCache({ stdTTL: this.ttlSeconds, checkperiod: 60 });

  constructor(private readonly emailService: EmailService) {}

  private makeOtp() {
    return String(randomInt(100000, 999999));
  }


  private incrCache(key: string, ttl: number): number {
    const current = this.cache.get<number>(key) || 0;
    const newValue = current + 1;
    
    // Giữ nguyên thời gian hết hạn cũ nếu key đã tồn tại, tránh bị reset thời gian khóa
    const currentTtl = this.cache.getTtl(key);
    if (currentTtl) {
       const remainingTtl = Math.max(0, (currentTtl - Date.now()) / 1000);
       this.cache.set(key, newValue, remainingTtl);
    } else {
       this.cache.set(key, newValue, ttl);
    }
    return newValue;
  }

  async sendOtpToEmail(email: string) {
    const blockKey = `otp:block:${email}`;
    if (this.cache.get(blockKey)) {
      throw new Error('Bạn đã thao tác quá nhiều. Vui lòng thử lại sau.');
    }

    const rateKey = `otp:rate:${email}`;
    const currentCount = this.cache.get<number>(rateKey) || 0;
    
    if (currentCount >= this.rateLimitMax) {
      // Khóa 1 tiếng nếu spam gửi mã
      this.cache.set(blockKey, true, this.rateLimitWindow); 
      throw new Error('Vượt quá số lần gửi OTP. Vui lòng thử lại sau.');
    }

    const otp = this.makeOtp();
    const codeKey = `otp:code:${email}`;

    // Lưu OTP vào Cache (sống đúng 5 phút)
    this.cache.set(codeKey, otp, this.ttlSeconds);

    // Tăng biến đếm rate limit
    this.incrCache(rateKey, this.rateLimitWindow);

    // Reset số lần nhập sai khi xin mã mới
    this.cache.del(`otp:attempts:${email}`);

    // Gửi mail bằng SendGrid
    await this.emailService.sendOtp(email, otp);
    return { sent: true };
  }

  async verify(email: string, code: string) {
    const blockKey = `otp:block:${email}`;
    if (this.cache.get(blockKey)) return { ok: false, reason: 'blocked' };

    const codeKey = `otp:code:${email}`;
    const savedCode = this.cache.get<string>(codeKey);
    
    if (!savedCode) return { ok: false, reason: 'expired' };

    if (savedCode === code) {
      // Thành công thì xóa mã OTP và lịch sử nhập sai
      this.cache.del(codeKey);
      this.cache.del(`otp:attempts:${email}`);
      return { ok: true };
    }

    // Nhập sai -> tăng biến đếm số lần sai
    const attemptKey = `otp:attempts:${email}`;
    const attempts = this.incrCache(attemptKey, this.ttlSeconds);

    if (attempts >= this.maxVerifyAttempts) {
      // Khóa 1 tiếng nếu nhập sai quá 5 lần
      this.cache.set(blockKey, true, this.rateLimitWindow);
      return { ok: false, reason: 'blocked' };
    }

    return { ok: false, reason: 'invalid' };
  }
}
