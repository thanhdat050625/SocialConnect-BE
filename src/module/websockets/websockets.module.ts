import { Module } from '@nestjs/common';
import { ChatGateway } from './websocket.gateway';
import { WebsocketsService } from './websockets.service';
import { UsersModule } from '../users/users.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { MessagesModule } from '../messages/messages.module';
import { AuthModule } from '../auth/auth.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from 'src/core/entities/user.entity';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([UserEntity]),
    ConversationsModule, 
    MessagesModule, 
    AuthModule],
  providers: [ChatGateway, WebsocketsService],
  exports: [WebsocketsService],
})
export class WebsocketsModule {}
