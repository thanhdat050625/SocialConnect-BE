import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { ENV_VARS } from '../../constants/env.constants';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private transporter: nodemailer.Transporter;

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
      const mailOptions = {
        from: `"Social Connect" <${process.env[ENV_VARS.EMAIL_USER]}>`,
        to: toEmail,
        subject: 'Mã xác thực OTP của bạn',
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>Chào mừng bạn đến với Social Connect!</h2>
            <p>Mã xác thực (OTP) của bạn là: <strong style="font-size: 24px; color: #4CAF50;">${otp}</strong></p>
            <p>Mã này sẽ hết hạn trong vòng 5 phút.</p>
            <p>Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
          </div>
        `,
      };

      await this.transporter.sendMail(mailOptions);
      this.logger.log(`OTP đã được gửi thành công tới ${toEmail}`);
    } catch (error) {
      this.logger.error(`Lỗi khi gửi email tới ${toEmail}:`, error);
      throw new Error('Không thể gửi email OTP lúc này.');
    }
  }
}
