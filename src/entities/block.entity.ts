import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('blocks')
export class BlockEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createAt: Date;

  @ManyToOne(() => UserEntity, user => user.blocksInitiated)
  @JoinColumn()
  blocker: UserEntity;

  @ManyToOne(() => UserEntity, user => user.blocksReceived)
  @JoinColumn()
  blocked: UserEntity;
}
