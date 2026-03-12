import { Module } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from './core/entities/user';
import { UserLocationEntity } from './core/entities/user-location';
import { PostEntity } from './core/entities/post';
import { PostLikeEntity } from './core/entities/post-like';
import { PostSaveEntity } from './core/entities/post-save';
import { PostCommentEntity } from './core/entities/post-comment';
import { PostAttachmentEntity } from './core/entities/post-attachment';
import { FriendEntity } from './core/entities/friend';
import { BlockEntity } from './core/entities/block';
import { ReportEntity } from './core/entities/report';
import { NotificationEntity } from './core/entities/notification';
import { ConversationEntity } from './core/entities/conversation';
import { MessageEntity } from './core/entities/message';
import { MessageAttachmentEntity } from './core/entities/message-attachment';
import { MediaObjectEntity } from './core/entities/media-object';
import { DataSource } from 'typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthController } from './module/auth/auth.controller';
import { AuthService } from './module/auth/auth.service';
import { UserService } from './module/users/users.service';
import { UserRepository } from './module/users/userRepository';
import { EmailService } from './module/email/email.service';
import { OtpService } from './module/auth/otp.service';
import { JwtModule } from '@nestjs/jwt';
import { MediaModule } from './module/media/media.module';
import { PostModule } from './module/post/post.module';
import { TokenBlacklistEntity } from './core/entities/token-black-list';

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
        synchronize: true,
      }),
    }),

    MediaModule,
    PostModule,
    ScheduleModule.forRoot(),
    JwtModule.registerAsync({
      global: true,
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
