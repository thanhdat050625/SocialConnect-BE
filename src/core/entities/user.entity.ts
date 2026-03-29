import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  OneToOne,
  OneToMany,
} from 'typeorm';
import { EUserGender, EUserRole } from './enum.entity';
import { UserLocationEntity } from './user-location.entity';
import { PostEntity } from './post.entity';
import { PostLikeEntity } from './post-like.entity';
import { PostSaveEntity } from './post-save.entity';
import { PostCommentEntity } from './post-comment.entity';
import { FriendEntity } from './friend.entity';
import { BlockEntity } from './block.entity';
import { ReportEntity } from './report.entity';
import { MessageEntity } from './message.entity';
import { NotificationEntity } from './notification.entity';
import { MediaObjectEntity } from './media-object.entity';
import { Exclude } from 'class-transformer';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  displayName: string;

  @Column({ unique: true })
  username: string;

  @Column({ unique: true })
  email: string;

  @Column({ select: false })
  @Exclude()
  passwordHash: string;

  @Column({ nullable: true })
  phone: string;

  @Column({ nullable: true })
  avatarUrl: string;

  @Column({ type: 'text', nullable: true })
  caption: string;

  @Column({ type: 'enum', enum: EUserGender, nullable: true })
  gender: EUserGender;

  @Column({ type: 'date', nullable: true })
  dob: Date;

  @Column({ type: 'enum', enum: EUserRole, default: EUserRole.CLIENT })
  role: EUserRole;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  joinAt: Date;

  @Column({ type: 'timestamp', nullable: true })
  lastActiveAt: Date;

  @Column({ default: false })
  isOnline: boolean;

  @Column({ default: true })
  visibility: boolean;

  @Column({ default: false })
  isBlock: boolean;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  lastSeenNotiAt: Date;

  @OneToOne(() => UserLocationEntity, (location) => location.user)
  location: UserLocationEntity;

  @OneToMany(() => PostEntity, (post) => post.author)
  posts: PostEntity[];

  @OneToMany(() => PostLikeEntity, (like) => like.user)
  postLikes: PostLikeEntity[];

  @OneToMany(() => PostSaveEntity, (save) => save.user)
  postSaves: PostSaveEntity[];

  @OneToMany(() => PostCommentEntity, (comment) => comment.user)
  comments: PostCommentEntity[];

  @OneToMany(() => FriendEntity, (friend) => friend.user1)
  friendsInitiated: FriendEntity[];

  @OneToMany(() => FriendEntity, (friend) => friend.user2)
  friendsReceived: FriendEntity[];

  @OneToMany(() => BlockEntity, (block) => block.blocker)
  blocksInitiated: BlockEntity[];

  @OneToMany(() => BlockEntity, (block) => block.blocked)
  blocksReceived: BlockEntity[];

  @OneToMany(() => ReportEntity, (report) => report.reporter)
  reports: ReportEntity[];

  @OneToMany(() => MessageEntity, (message) => message.sender)
  messages: MessageEntity[];

  @OneToMany(() => NotificationEntity, (notification) => notification.user)
  notifications: NotificationEntity[];

  @OneToMany(() => MediaObjectEntity, (media) => media.uploader)
  mediaObjects: MediaObjectEntity[];
}
