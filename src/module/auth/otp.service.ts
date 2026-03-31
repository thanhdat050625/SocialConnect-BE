import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common';
import { randomInt } from 'crypto';
import NodeCache from 'node-cache';
import { EmailService } from '../email/email.service';

type VerifyResult =
  | { ok: true }
  | { ok: false; reason: 'blocked' | 'expired' | 'invalid' };

@Injectable()
export class OtpService {
  private readonly logger = new Logger(OtpService.name);
  private readonly ttlSeconds = 300;
  private readonly rateLimitWindow = 60 * 60;
  private readonly rateLimitMax = 5;
  private readonly maxVerifyAttempts = 5;

  private readonly cache = new NodeCache({
    stdTTL: this.ttlSeconds,
    checkperiod: 60,
  });

  constructor(private readonly emailService: EmailService) {}

  private makeOtp() {
    return String(randomInt(100000, 999999));
  }

  private incrCache(key: string, ttl: number): number {
    const current = this.cache.get<number>(key) || 0;
    const newValue = current + 1;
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
      throw new HttpException(
        'Too many attempts. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const rateKey = `otp:rate:${email}`;
    const currentCount = this.cache.get<number>(rateKey) || 0;

    if (currentCount >= this.rateLimitMax) {
      this.cache.set(blockKey, true, this.rateLimitWindow);
      throw new HttpException(
        'OTP request limit exceeded. Please try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otp = this.makeOtp();
    const codeKey = `otp:code:${email}`;
    this.cache.set(codeKey, otp, this.ttlSeconds);
    this.incrCache(rateKey, this.rateLimitWindow);
    this.cache.del(`otp:attempts:${email}`);

    await this.emailService.sendOtp(email, otp);
    this.logger.log(`OTP sent to ${email}`);
    return { sent: true };
  }

  async verify(email: string, code: string): Promise<VerifyResult> {
    const blockKey = `otp:block:${email}`;
    if (this.cache.get(blockKey)) return { ok: false, reason: 'blocked' };

    const codeKey = `otp:code:${email}`;
    const savedCode = this.cache.get<string>(codeKey);
    if (!savedCode) return { ok: false, reason: 'expired' };

    if (savedCode === code) {
      this.cache.del(codeKey);
      this.cache.del(`otp:attempts:${email}`);
      return { ok: true };
    }

    const attemptKey = `otp:attempts:${email}`;
    const attempts = this.incrCache(attemptKey, this.ttlSeconds);
    if (attempts >= this.maxVerifyAttempts) {
      this.cache.set(blockKey, true, this.rateLimitWindow);
      return { ok: false, reason: 'blocked' };
    }

    return { ok: false, reason: 'invalid' };
  }
}
