import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FriendEntity } from '../../core/entities/friend.entity';
import { PostEntity } from '../../core/entities/post.entity';
import { UserEntity } from '../../core/entities/user.entity';
import { AuthModule } from '../auth/auth.module';
import { SearchController } from './search.controller';
import { SearchService } from './search.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([UserEntity, PostEntity, FriendEntity]),
  ],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}
