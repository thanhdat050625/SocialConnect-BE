import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlockEntity } from './core/entities/block.entity';
import { ConversationParticipantEntity } from './core/entities/conversation-participant.entity';
import { ConversationEntity } from './core/entities/conversation.entity';
import { FriendEntity } from './core/entities/friend.entity';
import { MediaObjectEntity } from './core/entities/media-object.entity';
import { MessageAttachmentEntity } from './core/entities/message-attachment.entity';
import { MessageEntity } from './core/entities/message.entity';
import { NotificationEntity } from './core/entities/notification.entity';
import { PostAttachmentEntity } from './core/entities/post-attachment.entity';
import { PostCommentAttachmentEntity } from './core/entities/post-comment-attachment.entity';
import { PostCommentEntity } from './core/entities/post-comment.entity';
import { PostLikeEntity } from './core/entities/post-like.entity';
import { PostSaveEntity } from './core/entities/post-save.entity';
import { PostEntity } from './core/entities/post.entity';
import { ReportEntity } from './core/entities/report.entity';
import { TokenBlacklistEntity } from './core/entities/token-black-list.entity';
import { UserLocationEntity } from './core/entities/user-location.entity';
import { UserEntity } from './core/entities/user.entity';
import { CustomThrottlerGuard } from './core/security/throttler/custom-throttler.guard';
import { ENV_VARS } from './constants/env.constants';
import { AuthModule } from './module/auth/auth.module';
import { ConversationsModule } from './module/conversations/conversations.module';
import { EmailModule } from './module/email/email.module';
import { MediaModule } from './module/media/media.module';
import { MessagesModule } from './module/messages/messages.module';
import { NotificationsModule } from './module/notifications/notifications.module';
import { PostModule } from './module/post/post.module';
import { SearchModule } from './module/search/search.module';
import { UsersModule } from './module/users/users.module';
import { WebsocketsModule } from './module/websockets/websockets.module';
import { CallsModule } from './module/calls/calls.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    WebsocketsModule,
    AuthModule,
    ConversationsModule,
    MessagesModule,
    NotificationsModule,
    UsersModule,
    EmailModule,
    MediaModule,
    CallsModule,
    PostModule,
    SearchModule,
    ScheduleModule.forRoot(),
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
          PostCommentAttachmentEntity,
          PostAttachmentEntity,
          FriendEntity,
          BlockEntity,
          ReportEntity,
          NotificationEntity,
          ConversationEntity,
          ConversationParticipantEntity,
          MessageEntity,
          MessageAttachmentEntity,
          MediaObjectEntity,
          TokenBlacklistEntity,
        ],
        synchronize:
          configService.get<string>(ENV_VARS.NODE_ENV) !== 'production',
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
