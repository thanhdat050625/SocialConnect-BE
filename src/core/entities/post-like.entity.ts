import { Entity, PrimaryGeneratedColumn, ManyToOne, Index } from 'typeorm';
import { UserEntity } from './user.entity';
import { PostEntity } from './post.entity';

@Index(['user', 'post'], { unique: true })
@Entity('post_likes')
export class PostLikeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.postLikes, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @ManyToOne(() => PostEntity, (post) => post.likes, { onDelete: 'CASCADE' })
  post: PostEntity;
}
