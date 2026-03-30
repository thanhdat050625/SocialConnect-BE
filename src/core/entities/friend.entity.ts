import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { UserEntity } from './user.entity';
import { EFriendshipStatus } from './enum.entity';

@Index(['user1', 'user2'], { unique: true })
@Entity('friends')
export class FriendEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: EFriendshipStatus,
    default: EFriendshipStatus.PENDING,
  })
  status: EFriendshipStatus;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createAt: Date;

  @ManyToOne(() => UserEntity, (user) => user.friendsInitiated, { onDelete: 'CASCADE' })
  @JoinColumn()
  user1: UserEntity;

  @ManyToOne(() => UserEntity, (user) => user.friendsReceived, { onDelete: 'CASCADE' })
  @JoinColumn()
  user2: UserEntity;
}
