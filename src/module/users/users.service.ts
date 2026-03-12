import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository';
import { UserEntity } from '../../core/entities/user';
import * as bcrypt from 'bcrypt';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UserService {
  constructor(private readonly userRepo: UsersRepository) {}

  async createUser(payload: CreateUserDto) {
    const [emailExists, usernameExists] = await Promise.all([
      this.userRepo.findByEmail(payload.email),
      this.userRepo.findByUsername(payload.username),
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

    const savedUser = await this.userRepo.createAndSave(newUserData);
    return savedUser;
  }

  async getUserForLogin(identifier: string) {
    return this.userRepo.findForLogin(identifier);
  }

  async getUserById(id: string) {
    const user = await this.userRepo.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async getUserByEmail(email: string) {
    return this.userRepo.findByEmail(email);
  }

  async updateUser(id: string, patch: Partial<UserEntity>) {
    const user = await this.userRepo.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return this.userRepo.update(id, patch);
  }

  async deleteUser(id: string) {
    const user = await this.userRepo.findById(id);
    if (!user) throw new NotFoundException('User not found');
    await this.userRepo.delete(id);
    return { deleted: true };
  }

  async listUsers(limit = 20, offset = 0) {
    return this.userRepo.list(limit, offset);
  }
}
