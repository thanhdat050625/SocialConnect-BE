import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { MessageEntity } from './message.entity';
import { MediaObjectEntity } from './media-object.entity';

@Entity('message_attachments')
export class MessageAttachmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @ManyToOne(() => MessageEntity, (message) => message.attachments, {
    onDelete: 'CASCADE',
  })
  message: MessageEntity;

  @ManyToOne(() => MediaObjectEntity)
  @JoinColumn({ name: 'mediaPublicId' })
  media: MediaObjectEntity;
}
