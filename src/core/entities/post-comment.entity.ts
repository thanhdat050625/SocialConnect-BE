import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { UserEntity } from './user.entity';
import { PostEntity } from './post.entity';
import { MediaObjectEntity } from './media-object.entity';
import { PostCommentAttachmentEntity } from './post-comment-attachment.entity';

@Entity('post_comments')
export class PostCommentEntity {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @ManyToOne(() => UserEntity, (user) => user.comments, { onDelete: 'CASCADE' })
  user: UserEntity;

  @ManyToOne(() => PostEntity, (post) => post.comments, { onDelete: 'CASCADE' })
  post: PostEntity;

  @ManyToOne(() => PostCommentEntity, (comment) => comment.replies, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  parentComment: PostCommentEntity | null;

  @OneToMany(() => PostCommentEntity, (comment) => comment.parentComment)
  replies: PostCommentEntity[];

  @ManyToOne(() => MediaObjectEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'mediaPublicId' })
  media: MediaObjectEntity | null;

  @OneToMany(
    () => PostCommentAttachmentEntity,
    (attachment) => attachment.comment,
  )
  attachments: PostCommentAttachmentEntity[];
}
