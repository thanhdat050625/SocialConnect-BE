import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { ENV_VARS } from '../../constants/env.constants';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env[ENV_VARS.EMAIL_USER],
        pass: process.env[ENV_VARS.EMAIL_PASS],
      },
    });
  }

  async sendOtp(toEmail: string, otp: string) {
    try {
      await this.transporter.sendMail({
        from: `"Social Connect" <${process.env[ENV_VARS.EMAIL_USER]}>`,
        to: toEmail,
        subject: 'OTP verification code',
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>Welcome to Social Connect!</h2>
            <p>Your OTP code is: <strong style="font-size: 24px; color: #4CAF50;">${otp}</strong></p>
            <p>This code expires in 5 minutes.</p>
            <p>Please do not share this code with anyone.</p>
          </div>
        `,
      });

      this.logger.log(`OTP sent successfully to ${toEmail}`);
    } catch (error) {
      const stack = error instanceof Error ? error.stack : String(error);
      this.logger.error(`Failed to send email to ${toEmail}`, stack);
      throw new ServiceUnavailableException('Cannot send OTP email right now.');
    }
  }
}
