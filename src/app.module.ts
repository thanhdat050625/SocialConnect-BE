import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';

import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from './entities/user.entity';
import { UserLocationEntity } from './entities/user-location.entity';
import { PostEntity } from './entities/post.entity';
import { PostLikeEntity } from './entities/post-like.entity';
import { PostSaveEntity } from './entities/post-save.entity';
import { PostCommentEntity } from './entities/post-comment.entity';
import { PostAttachmentEntity } from './entities/post-attachment.entity';
import { FriendEntity } from './entities/friend.entity';
import { BlockEntity } from './entities/block.entity';
import { ReportEntity } from './entities/report.entity';
import { NotificationEntity } from './entities/notification.entity';
import { ConversationEntity } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import { MessageAttachmentEntity } from './entities/message-attachment.entity';
import { MediaObjectEntity } from './entities/media-object.entity';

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
