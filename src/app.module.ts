import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlockEntity } from './core/entities/block';
import { ConversationEntity } from './core/entities/conversation';
import { FriendEntity } from './core/entities/friend';
import { MediaObjectEntity } from './core/entities/media-object';
import { MessageAttachmentEntity } from './core/entities/message-attachment';
import { MessageEntity } from './core/entities/message';
import { NotificationEntity } from './core/entities/notification';
import { PostAttachmentEntity } from './core/entities/post-attachment';
import { PostCommentEntity } from './core/entities/post-comment';
import { PostLikeEntity } from './core/entities/post-like';
import { PostSaveEntity } from './core/entities/post-save';
import { PostEntity } from './core/entities/post';
import { ReportEntity } from './core/entities/report';
import { TokenBlacklistEntity } from './core/entities/token-black-list';
import { UserLocationEntity } from './core/entities/user-location';
import { UserEntity } from './core/entities/user';
import { CustomThrottlerGuard } from './core/security/throttler/custom-throttler.guard';
import { ENV_VARS } from './constants/env.constants';
import { AuthModule } from './module/auth/auth.module';
import { EmailModule } from './module/email/email.module';
import { UsersModule } from './module/users/users.module';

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
        host: configService.get<string>(ENV_VARS.DB_HOST),
        port: configService.get<number>(ENV_VARS.DB_PORT),
        username: configService.get<string>(ENV_VARS.DB_USERNAME),
        password: configService.get<string>(ENV_VARS.DB_PASSWORD),
        database: configService.get<string>(ENV_VARS.DB_DATABASE),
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
        synchronize: configService.get<string>(ENV_VARS.NODE_ENV) !== 'production',
      }),
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: CustomThrottlerGuard,
    },
  ],
})
export class AppModule {}
