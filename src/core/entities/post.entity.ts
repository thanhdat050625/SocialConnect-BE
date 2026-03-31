import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import { UserEntity } from './user.entity';
import { PostLikeEntity } from './post-like.entity';
import { PostSaveEntity } from './post-save.entity';
import { PostCommentEntity } from './post-comment.entity';
import { PostAttachmentEntity } from './post-attachment.entity';
import { EPostType, EPostVisibility } from './enum.entity';

@Entity('posts')
export class PostEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'enum', enum: EPostType, default: EPostType.REGULAR })
  type: EPostType;

  @Column({ type: 'varchar', length: 36, nullable: true })
  originalPostId: string;

  @Column({
    type: 'enum',
    enum: EPostVisibility,
    default: EPostVisibility.PUBLIC,
  })
  visibility: EPostVisibility;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'int', default: 0 })
  likeCount: number;

  @Column({ type: 'int', default: 0 })
  commentCount: number;

  @Column({ type: 'int', default: 0 })
  shareCount: number;

  @Column({ type: 'boolean', default: false })
  isHiddenByAdmin: boolean;

  @ManyToOne(() => UserEntity, user => user.posts, { onDelete: 'CASCADE' })
  author: UserEntity;

  @OneToMany(() => PostLikeEntity, (like) => like.post)
  likes: PostLikeEntity[];

  @OneToMany(() => PostSaveEntity, (save) => save.post)
  saves: PostSaveEntity[];

  @OneToMany(() => PostCommentEntity, (comment) => comment.post)
  comments: PostCommentEntity[];

  @OneToMany(() => PostAttachmentEntity, (attachment) => attachment.post)
  attachments: PostAttachmentEntity[];
}
