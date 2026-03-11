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
import { TokenBlacklistEntity } from './core/entities/token-black-list';
import { AuthModule } from './module/auth/auth.module';
import { UsersModule } from './module/users/users.module';
import { EmailModule } from './module/email/email.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { CustomThrottlerGuard } from './core/security/throttler/custom-throttler.guard';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    UsersModule,
    EmailModule,
    ThrottlerModule.forRoot([
      {
        ttl: 1000,
        limit: 3,
      },
    ]),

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
  ],
  controllers: [],
  providers: [
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
  ],
})
export class AppModule {}
