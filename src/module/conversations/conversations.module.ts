import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConversationEntity } from '../../core/entities/conversation.entity';
import { MessageEntity } from '../../core/entities/message.entity';
import { UserEntity } from '../../core/entities/user.entity';
import { AuthModule } from '../auth/auth.module';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([ConversationEntity, UserEntity, MessageEntity]),
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService],
  exports: [ConversationsService],
})
export class ConversationsModule {}
