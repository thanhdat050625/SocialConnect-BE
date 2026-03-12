import { Module } from '@nestjs/common';
import { UserService } from './users.service';
import { UsersRepository } from './users.repository';
import { DataSource } from 'typeorm';

@Module({
  providers: [
    UserService,
    {
      provide: UsersRepository,
      useFactory: (dataSource: DataSource) => new UsersRepository(dataSource),
      inject: [DataSource],
    },
  ],
  exports: [UserService, UsersRepository],
})
export class UsersModule {}
