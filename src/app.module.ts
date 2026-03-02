import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';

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
        ],
        synchronize: true, // Tự động tạo bảng dựa trên code (Chỉ dùng khi dev)
      }),
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
