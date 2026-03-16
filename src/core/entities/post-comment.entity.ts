import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { UserEntity } from './user.entity';
import { PostEntity } from './post.entity';

@Entity('post_comments')
export class PostCommentEntity {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'text' })
  content: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @ManyToOne(() => UserEntity, user => user.comments, { onDelete: 'CASCADE' })
  user: UserEntity;

  @ManyToOne(() => PostEntity, post => post.comments, { onDelete: 'CASCADE' })
  post: PostEntity;

  @ManyToOne(() => PostCommentEntity, comment => comment.replies, { nullable: true, onDelete: 'SET NULL' })
  parentComment: PostCommentEntity;

  @OneToMany(() => PostCommentEntity, comment => comment.parentComment)
  replies: PostCommentEntity[];
}
