import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { UserEntity } from './user.entity';
import { ENotiType } from './enum.entity';

@Entity('notifications')
export class NotificationEntity {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'enum', enum: ENotiType })
  type: ENotiType;

  @Column()
  targetId: string;

  @Column({ type: 'text' })
  content: string;

  @Column({ default: false })
  isRead: boolean;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createAt: Date;

  @ManyToOne(() => UserEntity, user => user.notifications, { onDelete: 'CASCADE' })
  user: UserEntity;
}
