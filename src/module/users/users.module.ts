import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserService } from './users.service';
import { UserEntity } from '../../core/entities/user.entity';
import { UsersController } from './users.controller';
import { FriendEntity } from '../../core/entities/friend.entity';
import { AdminSeedService } from './admin-seed.service';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity, FriendEntity])],
  controllers: [UsersController],
  providers: [UserService, AdminSeedService, UserEntity],
  exports: [UserService, UserEntity],
})
export class UsersModule {}
