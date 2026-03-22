/* eslint-disable @typescript-eslint/require-await */
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { UserEntity } from 'src/core/entities/user.entity';
import { Repository } from 'typeorm';

@Injectable()
export class WebsocketsService {
  private connectedUsers = new Map<string, string>();

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  // Handle user online
  async handleUserOnline(userId: string, socketId: string): Promise<void> {
    this.connectedUsers.set(userId, socketId);
    await this.userRepository.update(userId, {
      isOnline: true,
      lastActiveAt: new Date(),
    });
  }

  // Handle user offline
  async handleUserOffline(socketId: string): Promise<string | null> {
    let disconnectedUserId: string | null = null;

    for (const [userId, sId] of this.connectedUsers.entries()) {
      if (sId === socketId) {
        disconnectedUserId = userId;
        break;
      }
    }

    if (disconnectedUserId) {
      this.connectedUsers.delete(disconnectedUserId);
      await this.userRepository.update(disconnectedUserId, {
        isOnline: false,
        lastActiveAt: new Date(),
      });
    }
    console.log(`${disconnectedUserId} đã offline`);
    return disconnectedUserId;
  }

  getSocketId(userId: string): string | undefined {
    return this.connectedUsers.get(userId);
  }

  async getOnlineUsers(): Promise<string[] | null> {
    return Array.from(this.connectedUsers.keys());
  }

  getUserIdBySocketId(socketId: string): string | null {
    for (const [userId, sId] of this.connectedUsers.entries()) {
      if (sId === socketId) return userId;
    }
    return null;
  }
}
