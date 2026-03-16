import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostAttachmentEntity } from '../../core/entities/post-attachment.entity';
import { PostCommentEntity } from '../../core/entities/post-comment.entity';
import { PostLikeEntity } from '../../core/entities/post-like.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { PostController } from './post.controller';
import { PostService } from './post.service';
import { VideosController } from './videos.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PostEntity, PostAttachmentEntity, PostCommentEntity, PostLikeEntity, MediaObjectEntity])],
  controllers: [PostController, VideosController],
  providers: [PostService],
})
export class PostModule {}
