import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsWhere, Repository } from 'typeorm';
import { ENotiSourceType, ENotiType } from '../../core/entities/enum.entity';
import { NotificationEntity } from '../../core/entities/notification.entity';
import { UserEntity } from '../../core/entities/user.entity';

type CreateNotificationInput = {
  userId: string;
  type: ENotiType;
  sourceType: ENotiSourceType;
  sourceId: string;
  content: string;
  url?: string;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(NotificationEntity)
    private readonly notificationRepository: Repository<NotificationEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) { }

  async createNotification(
    input: CreateNotificationInput,
    manager?: EntityManager,
  ) {
    const repository = manager
      ? manager.getRepository(NotificationEntity)
      : this.notificationRepository;

    const notification = repository.create({
      type: input.type,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      content: input.content,
      url: input.url ?? null,
      metadata: input.metadata ?? null,
      user: { id: input.userId } as UserEntity,
    });

    return repository.save(notification);
  }

  async createSystemNotification(
    input: CreateNotificationInput,
    manager?: EntityManager,
  ) {
    return this.createNotification(input, manager);
  }

  async getMyNotifications(
    userId: string,
    limit = 20,
    offset = 0,
    isRead?: boolean,
  ) {
    const where: FindOptionsWhere<NotificationEntity> = {
      user: { id: userId } as UserEntity,
    };

    if (typeof isRead === 'boolean') {
      where.isRead = isRead;
    }

    const [items, total] = await this.notificationRepository.findAndCount({
      where,
      relations: {
        user: true,
      },
      select: {
        id: true,
        type: true,
        sourceType: true,
        sourceId: true,
        content: true,
        url: true,
        metadata: true,
        isRead: true,
        createAt: true,
        user: {
          id: true,
          displayName: true,
          avatarUrl: true,
        }
      },
      order: { createAt: 'DESC' },
      take: limit,
      skip: offset,
    });

    return {
      total,
      items,
    };
  }

  async markAsRead(notificationId: number, userId: string) {
    const notification = await this.notificationRepository.findOne({
      where: {
        id: notificationId,
        user: { id: userId } as UserEntity,
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (!notification.isRead) {
      notification.isRead = true;
      await this.notificationRepository.save(notification);
    }

    return {
      success: true,
      message: 'Notification marked as read',
      data: notification,
    };
  }

  async getUnseenCount(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });

    const count = await this.notificationRepository
      .createQueryBuilder('noti')
      .where('noti.user = :userId', { userId })
      .andWhere('noti.createAt > :lastSeen', { lastSeen: user?.lastSeenNotiAt })
      .getCount();
    console.log(count);

    return { unseenCount: count };
  }

  async markAllAsSeen(userId: string) {
    await this.userRepository.update(userId, {
      lastSeenNotiAt: new Date(),
    });
    return { success: true };
  }
}
