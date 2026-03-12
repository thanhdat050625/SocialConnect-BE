import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostService } from './post.service';
import { PostController } from './post.controller';
import { PostEntity } from 'src/core/entities/post';
import { PostAttachmentEntity } from 'src/core/entities/post-attachment';
import { MediaObjectEntity } from 'src/core/entities/media-object';
import { MediaModule } from '../media/media.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PostEntity, PostAttachmentEntity, MediaObjectEntity]),
    MediaModule,
  ],
  providers: [PostService],
  controllers: [PostController],
})
export class PostModule {}
