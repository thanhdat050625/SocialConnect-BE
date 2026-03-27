import { Entity, PrimaryGeneratedColumn, ManyToOne, Index } from 'typeorm';
import { UserEntity } from './user.entity';
import { PostEntity } from './post.entity';

@Index(['user', 'post'], { unique: true })
@Entity('post_saves')
export class PostSaveEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => UserEntity, (user) => user.postSaves, {
    onDelete: 'CASCADE',
  })
  user: UserEntity;

  @ManyToOne(() => PostEntity, (post) => post.saves, { onDelete: 'CASCADE' })
  post: PostEntity;
}
