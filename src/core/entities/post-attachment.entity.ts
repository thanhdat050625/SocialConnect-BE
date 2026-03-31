import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { PostEntity } from './post.entity';
import { MediaObjectEntity } from './media-object.entity';

@Entity('post_attachments')
export class PostAttachmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', default: 0 })
  sortOrder: number;

  @ManyToOne(() => PostEntity, (post) => post.attachments, {
    onDelete: 'CASCADE',
  })
  post: PostEntity;

  @ManyToOne(() => MediaObjectEntity)
  @JoinColumn({ name: 'mediaPublicId' })
  media: MediaObjectEntity;
}
