import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { MediaObjectEntity } from './media-object.entity';
import { PostCommentEntity } from './post-comment.entity';

@Entity('post_comment_attachments')
export class PostCommentAttachmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @ManyToOne(() => PostCommentEntity, (comment) => comment.attachments, {
    onDelete: 'CASCADE',
  })
  comment: PostCommentEntity;

  @ManyToOne(() => MediaObjectEntity)
  @JoinColumn({ name: 'mediaPublicId' })
  media: MediaObjectEntity;
}
