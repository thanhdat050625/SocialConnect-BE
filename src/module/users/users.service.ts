import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../../core/entities/user.entity';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from './dto/create-user.dto';
import { PostEntity } from '../../core/entities/post.entity';
import { FriendEntity } from '../../core/entities/friend.entity';
import { EFriendshipStatus } from '../../core/entities/enum.entity';
import { MeProfileDto } from './dto/me-profile.dto';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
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
    return this.userRepository.createQueryBuilder('user')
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
        .andWhere('friend.status = :status', { status: EFriendshipStatus.ACCEPTED })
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

  async getUserByEmail(email: string) {
    return this.userRepository.findOne({ where: { email } });
  }

  async updateUser(id: string, patch: Partial<UserEntity>) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    
    await this.userRepository.update(id, patch);
    return this.userRepository.findOne({ where: { id } });
  }

  async deleteUser(id: string) {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    
    await this.userRepository.delete(id);
    return { deleted: true };
  }

  async listUsers(limit = 20, offset = 0) {
    return this.userRepository.find({ take: limit, skip: offset });
  }

  async updatePasswordByEmail(email: string, newPassword: string) {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) throw new NotFoundException('User not found');
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userRepository.update(user.id, { passwordHash: hashedPassword });
    return { message: 'Password updated successfully' };
  }
}
