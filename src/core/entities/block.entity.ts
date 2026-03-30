import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { UserEntity } from './user.entity';

@Index(['blocker', 'blocked'], { unique: true })
@Entity('blocks')
export class BlockEntity {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createAt: Date;

  @ManyToOne(() => UserEntity, (user) => user.blocksInitiated, { onDelete: 'CASCADE' })
  @JoinColumn()
  blocker: UserEntity;

  @ManyToOne(() => UserEntity, (user) => user.blocksReceived, { onDelete: 'CASCADE' })
  @JoinColumn()
  blocked: UserEntity;
}
