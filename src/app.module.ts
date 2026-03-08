import { Module } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from './entities/user';
import { UserLocationEntity } from './entities/user-location';
import { PostEntity } from './entities/post';
import { PostLikeEntity } from './entities/post-like';
import { PostSaveEntity } from './entities/post-save';
import { PostCommentEntity } from './entities/post-comment';
import { PostAttachmentEntity } from './entities/post-attachment';
import { FriendEntity } from './entities/friend';
import { BlockEntity } from './entities/block';
import { ReportEntity } from './entities/report';
import { NotificationEntity } from './entities/notification';
import { ConversationEntity } from './entities/conversation';
import { MessageEntity } from './entities/message';
import { MessageAttachmentEntity } from './entities/message-attachment';
import { MediaObjectEntity } from './entities/media-object';
import { DataSource } from 'typeorm';
import { AuthController } from './controllers/authController';
import { AuthService } from './services/authService';
import { UserService } from './services/userService';
import { UserRepository } from './repositories/userRepository';
import { EmailService } from './services/emailService';
import { OtpService } from './services/otpService';
import { JwtModule } from '@nestjs/jwt/dist/jwt.module';
import { TokenBlacklistEntity } from './entities/token-black-list';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'mysql',
        host: configService.get<string>('DB_HOST'),
        port: configService.get<number>('DB_PORT'),
        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_DATABASE'),
        entities: [
          UserEntity,
          UserLocationEntity,
          PostEntity,
          PostLikeEntity,
          PostSaveEntity,
          PostCommentEntity,
          PostAttachmentEntity,
          FriendEntity,
          BlockEntity,
          ReportEntity,
          NotificationEntity,
          ConversationEntity,
          MessageEntity,
          MessageAttachmentEntity,
          MediaObjectEntity,
          TokenBlacklistEntity,
        ],
        synchronize: true, // Tự động tạo bảng dựa trên code (Chỉ dùng khi dev)
      }),
    }),

    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: { 
          expiresIn: (configService.get<string>('JWT_EXPIRES_IN')) as any 
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    UserService,
    {
      provide: UserRepository,
      useFactory: (dataSource: DataSource) => new UserRepository(dataSource),
      inject: [DataSource],
    },
    EmailService,
    OtpService,
  ],
})
export class AppModule {}
