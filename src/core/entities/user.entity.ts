import { Entity, Column, PrimaryGeneratedColumn, OneToOne, OneToMany } from 'typeorm';
import { EUserGender, EUserRole } from './enum';
import { UserLocationEntity } from './user-location';
import { PostEntity } from './post';
import { PostLikeEntity } from './post-like';
import { PostSaveEntity } from './post-save';
import { PostCommentEntity } from './post-comment';
import { FriendEntity } from './friend';
import { BlockEntity } from './block';
import { ReportEntity } from './report';
import { MessageEntity } from './message';
import { NotificationEntity } from './notification';
import { MediaObjectEntity } from './media-object';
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

  @OneToOne(() => UserLocationEntity, location => location.user)
  location: UserLocationEntity;

  @OneToMany(() => PostEntity, post => post.author)
  posts: PostEntity[];

  @OneToMany(() => PostLikeEntity, like => like.user)
  postLikes: PostLikeEntity[];

  @OneToMany(() => PostSaveEntity, save => save.user)
  postSaves: PostSaveEntity[];

  @OneToMany(() => PostCommentEntity, comment => comment.user)
  comments: PostCommentEntity[];

  @OneToMany(() => FriendEntity, friend => friend.user1)
  friendsInitiated: FriendEntity[];

  @OneToMany(() => FriendEntity, friend => friend.user2)
  friendsReceived: FriendEntity[];

  @OneToMany(() => BlockEntity, block => block.blocker)
  blocksInitiated: BlockEntity[];

  @OneToMany(() => BlockEntity, block => block.blocked)
  blocksReceived: BlockEntity[];

  @OneToMany(() => ReportEntity, report => report.reporter)
  reports: ReportEntity[];

  @OneToMany(() => MessageEntity, message => message.sender)
  messages: MessageEntity[];

  @OneToMany(() => NotificationEntity, notification => notification.user)
  notifications: NotificationEntity[];

  @OneToMany(() => MediaObjectEntity, media => media.uploader)
  mediaObjects: MediaObjectEntity[];
}