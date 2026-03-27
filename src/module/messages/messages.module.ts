import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { MessageAttachmentEntity } from '../../core/entities/message-attachment.entity';
import { MessageEntity } from '../../core/entities/message.entity';
import { AuthModule } from '../auth/auth.module';
import { ConversationsModule } from '../conversations/conversations.module';
import { MessagesController } from './messages.controller';
import { MessagesService } from './messages.service';

@Module({
  imports: [
    AuthModule,
    ConversationsModule,
    TypeOrmModule.forFeature([
      MessageEntity,
      MessageAttachmentEntity,
      MediaObjectEntity,
    ]),
  ],
  controllers: [MessagesController],
  providers: [MessagesService],
  exports: [MessagesService],
})
export class MessagesModule {}
