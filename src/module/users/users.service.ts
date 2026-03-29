import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { UserEntity } from '../../core/entities/user.entity';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from './dto/create-user.dto';
import { PostEntity } from '../../core/entities/post.entity';
import { FriendEntity } from '../../core/entities/friend.entity';
import { EFriendshipStatus, EUserRole } from '../../core/entities/enum.entity';
import { MeProfileDto } from './dto/me-profile.dto';
import { AddFriendDto } from './dto/add-friend.dto';
import { FriendListItemDto } from './dto/friend-list-item.dto';
import { AdminUserListItemDto } from './dto/admin-user-list-item.dto';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(FriendEntity)
    private readonly friendRepository: Repository<FriendEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async createUser(payload: CreateUserDto) {
    const [emailExists, usernameExists] = await Promise.all([
      this.userRepository.findOne({ where: { email: payload.email } }),
      this.userRepository.findOne({ where: { username: payload.username } }),
    ]);

    if (emailExists) throw new ConflictException('Email đã được sử dụng');
    if (usernameExists) throw new ConflictException('Username đã được sử dụng');

    const hashedPassword = await bcrypt.hash(payload.password, 10);

    const newUserData = {
      email: payload.email,
      username: payload.username,
      displayName: payload.displayName,
      passwordHash: hashedPassword,
      avatarUrl: payload.avatarUrl,
    };

    const entity = this.userRepository.create(newUserData);
    return this.userRepository.save(entity);
  }

  async getUserForLogin(identifier: string) {
    return this.userRepository
      .createQueryBuilder('user')
      .where('user.username = :identifier', { identifier })
      .orWhere('user.email = :identifier', { identifier })
      .addSelect('user.passwordHash')
      .getOne();
  }

  async getUserById(id: string) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async getMeProfileById(id: string): Promise<MeProfileDto> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const [postCount, friendCount] = await Promise.all([
      this.userRepository.manager
        .createQueryBuilder(PostEntity, 'post')
        .leftJoin('post.author', 'author')
        .where('author.id = :userId', { userId: id })
        .getCount(),
      this.userRepository.manager
        .createQueryBuilder(FriendEntity, 'friend')
        .leftJoin('friend.user1', 'user1')
        .leftJoin('friend.user2', 'user2')
        .where('(user1.id = :userId OR user2.id = :userId)', { userId: id })
        .andWhere('friend.status = :status', {
          status: EFriendshipStatus.ACCEPTED,
        })
        .getCount(),
    ]);

    return {
      id: user.id,
      displayName: user.displayName?.trim() || user.username,
      username: user.username,
      email: user.email,
      phone: user.phone ?? '',
      role: user.role,
      isOnline: Boolean(user.isOnline),
      postCount,
      friendCount,
      caption: user.caption ?? null,
      avatarUrl: user.avatarUrl ?? null,
    };
  }

  async getOtherUserProfileById(targetUserId: string, currentUserId: string) {
    const user = await this.userRepository.findOne({ where: { id: targetUserId } });
    if (!user) throw new NotFoundException('User not found');

    const [postCount, friendCount] = await Promise.all([
      this.userRepository.manager
        .createQueryBuilder(PostEntity, 'post')
        .leftJoin('post.author', 'author')
        .where('author.id = :userId', { userId: targetUserId })
        .getCount(),
      this.userRepository.manager
        .createQueryBuilder(FriendEntity, 'friend')
        .leftJoin('friend.user1', 'user1')
        .leftJoin('friend.user2', 'user2')
        .where('(user1.id = :userId OR user2.id = :userId)', { userId: targetUserId })
        .andWhere('friend.status = :status', { status: EFriendshipStatus.ACCEPTED })
        .getCount(),
    ]);

    let friendshipStatus: 'NONE' | 'FRIEND' | 'REQUEST_SENT' | 'REQUEST_RECEIVED' = 'NONE';
    if (targetUserId !== currentUserId) {
      const relation = await this.friendRepository
        .createQueryBuilder('friend')
        .leftJoinAndSelect('friend.user1', 'user1')
        .leftJoinAndSelect('friend.user2', 'user2')
        .where('(user1.id = :currentUserId AND user2.id = :targetUserId)', { currentUserId, targetUserId })
        .orWhere('(user1.id = :targetUserId AND user2.id = :currentUserId)', { currentUserId, targetUserId })
        .getOne();

      if (relation) {
        if (relation.status === EFriendshipStatus.ACCEPTED) {
          friendshipStatus = 'FRIEND';
        } else if (relation.status === EFriendshipStatus.PENDING) {
          friendshipStatus = relation.user1?.id === currentUserId ? 'REQUEST_SENT' : 'REQUEST_RECEIVED';
        }
      }
    }

    return {
      id: user.id,
      displayName: user.displayName?.trim() || user.username,
      username: user.username,
      email: user.email,
      phone: user.phone ?? '',
      role: user.role,
      isOnline: Boolean(user.isOnline),
      postCount,
      friendCount,
      caption: user.caption ?? null,
      avatarUrl: user.avatarUrl ?? null,
      friendshipStatus,
    };
  }

  async getUserByEmail(email: string) {
    return this.userRepository.findOne({ where: { email } });
  }

  async updateUser(id: string, patch: Partial<UserEntity>) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    const updated = this.userRepository.merge(user, patch);
    return this.userRepository.save(updated);
  }

  async deleteUser(id: string) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === EUserRole.ADMIN) {
      throw new ConflictException('Cannot delete admin account');
    }
    
    await this.userRepository.delete(id);
    return { deleted: true };
  }

  async lockUser(id: string) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === EUserRole.ADMIN) {
      throw new ConflictException('Cannot lock admin account');
    }
    if (user.isBlock) {
      return { locked: true, message: 'User is already locked' };
    }

    await this.userRepository.update(id, { isBlock: true, isOnline: false });
    return { locked: true, message: 'User locked successfully' };
  }

  async unlockUser(id: string) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === EUserRole.ADMIN) {
      throw new ConflictException('Cannot unlock admin account');
    }
    if (!user.isBlock) {
      return { unlocked: true, message: 'User is already unlocked' };
    }

    await this.userRepository.update(id, { isBlock: false });
    return { unlocked: true, message: 'User unlocked successfully' };
  }

  async listUsers(limit = 20, offset = 0) {
    return this.userRepository.find({ take: limit, skip: offset });
  }

  async getAdminManageableUsers(limit = 100, offset = 0): Promise<AdminUserListItemDto[]> {
    const users = await this.userRepository
      .createQueryBuilder('user')
      .where('user.role != :adminRole', { adminRole: EUserRole.ADMIN })
      .orderBy('user.displayName', 'ASC')
      .addOrderBy('user.username', 'ASC')
      .skip(offset)
      .take(limit)
      .getMany();

    return users.map(user => ({
      id: user.id,
      displayName: user.displayName?.trim() || user.username,
      username: user.username,
      email: user.email,
      avatarUrl: user.avatarUrl ?? null,
      role: String(user.role),
      isBlock: Boolean(user.isBlock),
    }));
  }

  async updatePasswordByEmail(email: string, newPassword: string) {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new NotFoundException('User not found');
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userRepository.update(user.id, { passwordHash: hashedPassword });
    return { message: 'Password updated successfully' };
  }

  async changePasswordByUserId(
    userId: string,
    newPassword: string,
    confirmPassword: string,
  ) {
    if (newPassword !== confirmPassword) {
      throw new ConflictException('Confirm password does not match');
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userRepository.update(user.id, { passwordHash: hashedPassword });
    return { message: 'Password updated successfully' };
  }

  async addFriend(userId: string, payload: AddFriendDto) {
    const { friendId } = payload;

    if (userId === friendId) {
      throw new ConflictException('Cannot send friend request to yourself');
    }

    return this.dataSource.transaction(async (manager) => {
      const sortedUserIds = [userId, friendId].sort();
      const lockedUsers = await manager
        .getRepository(UserEntity)
        .createQueryBuilder('user')
        .where('user.id IN (:...ids)', { ids: sortedUserIds })
        .setLock('pessimistic_write')
        .getMany();

      if (lockedUsers.length !== 2) {
        throw new NotFoundException('User not found');
      }

      const existingRelation = await manager
        .getRepository(FriendEntity)
        .createQueryBuilder('friend')
        .leftJoinAndSelect('friend.user1', 'user1')
        .leftJoinAndSelect('friend.user2', 'user2')
        .where('(user1.id = :userId AND user2.id = :friendId)', {
          userId,
          friendId,
        })
        .orWhere('(user1.id = :friendId AND user2.id = :userId)', {
          userId,
          friendId,
        })
        .setLock('pessimistic_write')
        .getOne();

      if (existingRelation) {
        if (existingRelation.status === EFriendshipStatus.ACCEPTED) {
          throw new ConflictException('Already friends');
        }

        const isCrossPending =
          existingRelation.user1?.id === friendId &&
          existingRelation.user2?.id === userId;

        if (isCrossPending) {
          throw new ConflictException(
            'Incoming friend request already exists. Please accept it.',
          );
        }

        throw new ConflictException('Friend request already exists');
      }

      const relation = manager.getRepository(FriendEntity).create({
        user1: { id: userId } as UserEntity,
        user2: { id: friendId } as UserEntity,
        status: EFriendshipStatus.PENDING,
      });

      await manager.getRepository(FriendEntity).save(relation);

      return {
        success: true,
        message: 'Friend request sent',
        data: {
          requestId: relation.id,
          fromUserId: userId,
          toUserId: friendId,
          status: EFriendshipStatus.PENDING,
        },
      };
    });
  }

  async acceptFriendRequest(userId: string, friendId: string) {
    const relation = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoin('friend.user1', 'user1')
      .leftJoin('friend.user2', 'user2')
      .where('(user1.id = :friendId AND user2.id = :userId)', {
        userId,
        friendId,
      })
      .andWhere('friend.status = :status', {
        status: EFriendshipStatus.PENDING,
      })
      .getOne();

    if (!relation) {
      throw new NotFoundException('Friend request not found');
    }

    relation.status = EFriendshipStatus.ACCEPTED;
    await this.friendRepository.save(relation);

    return {
      success: true,
      message: 'Friend request accepted',
    };
  }

  async rejectFriendRequest(userId: string, friendId: string) {
    const relation = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoin('friend.user1', 'user1')
      .leftJoin('friend.user2', 'user2')
      .where('(user1.id = :friendId AND user2.id = :userId)', {
        userId,
        friendId,
      })
      .andWhere('friend.status = :status', {
        status: EFriendshipStatus.PENDING,
      })
      .getOne();

    if (!relation) {
      throw new NotFoundException('Friend request not found');
    }

    await this.friendRepository.delete(relation.id);

    return {
      success: true,
      message: 'Friend request rejected',
    };
  }

  async getListAddFriendRequests(userId: string) {
    const requests = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoinAndSelect('friend.user1', 'user1')
      .leftJoinAndSelect('friend.user2', 'user2')
      .where('user2.id = :userId', { userId })
      .andWhere('friend.status = :status', {
        status: EFriendshipStatus.PENDING,
      })
      .getMany();

    return requests;
  }

  async getFriendsByUserId(userId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException(
        'User not found in DB (token invalid or DB wiped)',
      );
    }

    const relations = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoinAndSelect('friend.user1', 'user1')
      .leftJoinAndSelect('friend.user2', 'user2')
      .where('(user1.id = :userId OR user2.id = :userId)', { userId })
      .andWhere('friend.status = :status', {
        status: EFriendshipStatus.ACCEPTED,
      })
      .orderBy('friend.createAt', 'DESC')
      .getMany();

    const seen = new Set<string>();
    const friends: FriendListItemDto[] = [];

    for (const relation of relations) {
      const friend =
        relation.user1?.id === userId ? relation.user2 : relation.user1;
      if (!friend || seen.has(friend.id)) {
        continue;
      }
      seen.add(friend.id);
      friends.push(FriendListItemDto.fromEntity(friend));
    }

    return {
      total: friends.length,
      friends,
    };
  }

  async deleteFriend(userId: string, friendId: string) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException(
        'User not found in DB (token invalid or DB wiped)',
      );
    }

    const relation = await this.friendRepository
      .createQueryBuilder('friend')
      .leftJoin('friend.user1', 'user1')
      .leftJoin('friend.user2', 'user2')
      .where('(user1.id = :userId AND user2.id = :friendId)', {
        userId,
        friendId,
      })
      .orWhere('(user1.id = :friendId AND user2.id = :userId)', {
        userId,
        friendId,
      })
      .andWhere('friend.status = :status', {
        status: EFriendshipStatus.ACCEPTED,
      })
      .getOne();

    if (!relation) {
      throw new NotFoundException('Friend relationship not found');
    }

    await this.friendRepository.delete(relation.id);
    return {
      success: true,
      message: 'Friend deleted successfully',
    };
  }

  async cancelFriendRequest(userId: string, friendId: string) {
  const relation = await this.friendRepository
    .createQueryBuilder('friend')
    .leftJoin('friend.user1', 'user1')
    .leftJoin('friend.user2', 'user2')
    .where('(user1.id = :userId AND user2.id = :friendId)', {
      userId,
      friendId,
    })
    .andWhere('friend.status = :status', {
      status: EFriendshipStatus.PENDING,
    })
    .getOne();

  if (!relation) {
    throw new NotFoundException('Friend request not found or already accepted/rejected');
  }

  await this.friendRepository.delete(relation.id);

  return {
    success: true,
    message: 'Friend request canceled successfully',
  };
}
}
