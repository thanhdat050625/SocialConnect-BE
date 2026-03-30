import { Entity, PrimaryColumn, Column, ManyToOne } from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('media_objects')
export class MediaObjectEntity {
  @PrimaryColumn()
  publicId: string;

  @Column({ type: 'bigint', nullable: true })
  width: number;

  @Column({ type: 'bigint', nullable: true })
  height: number;

  @Column({ nullable: true })
  resourceType: string;

  @Column({ nullable: true })
  format: string;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'bigint', nullable: true })
  bytes: number;

  @Column()
  secureUrl: string;

  @Column({ type: 'double precision', nullable: true })
  duration: number;

  @Column({ default: false })
  isAudio: boolean;

  @ManyToOne(() => UserEntity, (user) => user.mediaObjects, { nullable: true, onDelete: 'CASCADE' })
  uploader: UserEntity;
}
