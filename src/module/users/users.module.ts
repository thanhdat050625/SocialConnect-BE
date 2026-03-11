import { Module } from '@nestjs/common';
import { UserService } from './users.service';
import { UserRepository } from './userRepository';
import { DataSource } from 'typeorm';

@Module({
  providers: [
    UserService,
    {
      provide: UserRepository,
      useFactory: (dataSource: DataSource) => new UserRepository(dataSource),
      inject: [DataSource],
    },
  ],
  exports: [UserService, UserRepository],
})
export class UsersModule {}
