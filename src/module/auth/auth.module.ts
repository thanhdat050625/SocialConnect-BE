import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { OtpService } from './otp.service';
import { TokenBlacklistCleanupService } from './token-blacklist-cleanup.service';
import { UsersModule } from '../users/users.module';
import { EmailModule } from '../email/email.module';
import { ENV_VARS } from '../../constants/env.constants';
import { StringValue } from 'ms';

@Module({
  imports: [
    UsersModule,
    EmailModule,
    JwtModule.registerAsync({
      global: true,

      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>(ENV_VARS.JWT_SECRET),
        signOptions: {
          expiresIn: (configService.get<string>(ENV_VARS.JWT_EXPIRES_IN) ??
            '3600s') as StringValue,
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, OtpService, TokenBlacklistCleanupService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
