import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostAttachmentEntity } from '../../core/entities/post-attachment.entity';
import { PostCommentAttachmentEntity } from '../../core/entities/post-comment-attachment.entity';
import { PostCommentEntity } from '../../core/entities/post-comment.entity';
import { PostLikeEntity } from '../../core/entities/post-like.entity';
import { PostSaveEntity } from '../../core/entities/post-save.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { FriendEntity } from '../../core/entities/friend.entity';
import { PostController } from './post.controller';
import { PostService } from './post.service';
import { VideosController } from './videos.controller';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      PostEntity,
      PostAttachmentEntity,
      PostCommentEntity,
      PostCommentAttachmentEntity,
      PostLikeEntity,
      PostSaveEntity,
      MediaObjectEntity,
      FriendEntity,
    ]),
    UsersModule,
    NotificationsModule,
  ],
  controllers: [PostController, VideosController],
  providers: [PostService],
})
export class PostModule {}
