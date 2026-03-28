import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, MoreThan, Repository } from 'typeorm';
import { ConversationEntity } from '../../core/entities/conversation.entity';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { EMessageType } from '../../core/entities/enum.entity';
import { MessageAttachmentEntity } from '../../core/entities/message-attachment.entity';
import { MessageEntity } from '../../core/entities/message.entity';
import { UserEntity } from '../../core/entities/user.entity';
import { CustomException } from '../../core/exceptions/custom.exception';
import { ConversationsService } from '../conversations/conversations.service';
import { GetMessagesDto } from './dto/get-messages.dto';
import { SendMessageDto } from './dto/send-message.dto';

@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
    @InjectRepository(MessageAttachmentEntity)
    private readonly messageAttachmentRepository: Repository<MessageAttachmentEntity>,
    @InjectRepository(MediaObjectEntity)
    private readonly mediaRepository: Repository<MediaObjectEntity>,
    private readonly conversationsService: ConversationsService,
  ) { }

  async sendMessage(userId: string, dto: SendMessageDto) {
    try {
      await this.conversationsService.ensureParticipant(
        dto.conversationId,
        userId,
      );
      const mediaPublicIds = dto.mediaPublicIds ?? [];
      const text = dto.text?.trim() ?? '';
      const type =
        dto.type ??
        (mediaPublicIds.length > 0 ? EMessageType.MEDIA : EMessageType.TEXT);

      if (!text && mediaPublicIds.length === 0) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'MESSAGE_CONTENT_REQUIRED',
          'Message content is required',
        );
      }

      const message = this.messageRepository.create({
        type,
        text: text || null,
        replyToMessageId: dto.replyToMessageId ?? null,
        isRead: false,
      });
      message.sender = { id: userId } as UserEntity;
      message.conversation = { id: dto.conversationId } as ConversationEntity;
      const savedMessage = await this.messageRepository.save(message);

      if (mediaPublicIds.length > 0) {
        const mediaObjects = await this.mediaRepository.findBy({
          publicId: In(mediaPublicIds),
        });
        if (mediaObjects.length === 0) {
          throw new CustomException(
            HttpStatus.BAD_REQUEST,
            'MEDIA_NOT_FOUND',
            'Media not found',
          );
        }

        const mediaByPublicId = new Map(
          mediaObjects.map((item) => [item.publicId, item]),
        );
        const orderedMedia = mediaPublicIds
          .map((publicId) => mediaByPublicId.get(publicId))
          .filter((media): media is MediaObjectEntity => Boolean(media));

        const attachments = orderedMedia.map((media, index) =>
          this.messageAttachmentRepository.create({
            message: savedMessage,
            media,
            sortOrder: index,
          }),
        );
        await this.messageAttachmentRepository.save(attachments);
      }

      await this.conversationsService.markLastMessage(dto.conversationId, savedMessage.id, userId);

      const fullMessage = await this.messageRepository.findOne({
        where: { id: savedMessage.id },
        relations: ['sender', 'attachments', 'attachments.media'],
      });
      if (!fullMessage) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'MESSAGE_NOT_FOUND',
          'Message not found after send',
        );
      }

      let repliedMessage: MessageEntity | undefined = undefined;
      if (fullMessage.replyToMessageId) {
        repliedMessage = await this.messageRepository.findOne({
          where: { id: fullMessage.replyToMessageId },
          relations: ['sender'],
        }) || undefined;
      }

      return this.toMessageResponse(fullMessage, repliedMessage);
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'SEND_MESSAGE_FAILED',
        'Failed to send message',
      );
    }
  }

  async getMessages(
    userId: string,
    conversationId: string,
    query: GetMessagesDto,
  ) {
    try {
      await this.conversationsService.ensureParticipant(conversationId, userId);

      const page = query.page ?? 1;
      const limit = query.limit ?? 20;
      const skip = (page - 1) * limit;

      const [messages, totalItems] = await this.messageRepository.findAndCount({
        where: { conversation: { id: conversationId } },
        relations: ['sender', 'attachments', 'attachments.media'],
        order: { createAt: 'DESC' },
        skip,
        take: limit,
      });

      const replyIds = [...new Set(messages.map(m => m.replyToMessageId).filter(id => id))] as string[];
      let repliedMessagesMap = new Map<string, MessageEntity>();

      if (replyIds.length > 0) {
        const repliedMessages = await this.messageRepository.find({
          where: { id: In(replyIds) },
          relations: ['sender']
        });
        repliedMessagesMap = new Map(repliedMessages.map(m => [m.id, m]));
      }

      return {
        messages: messages.map((message) =>
          this.toMessageResponse(message, repliedMessagesMap.get(message.replyToMessageId ?? ''))
        ),
        meta: {
          totalItems,
          itemCount: messages.length,
          itemsPerPage: limit,
          totalPages: Math.ceil(totalItems / limit),
          currentPage: page,
        },
      };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_MESSAGES_FAILED',
        'Failed to retrieve messages',
      );
    }
  }

  async getConversationMedias(
    userId: string,
    conversationId: string,
    query: GetMessagesDto,
  ) {
    try {
      await this.conversationsService.ensureParticipant(conversationId, userId);

      const page = query.page ?? 1;
      const limit = query.limit ?? 20;
      const skip = (page - 1) * limit;

      const [attachments, totalItems] = await this.messageAttachmentRepository.findAndCount({
        where: {
          message: {
            conversation: { id: conversationId },
            isRecall: false,
          },
          media: {
            resourceType: In(['image', 'video']),
            isAudio: false,
          },
        },
        relations: ['message', 'message.sender', 'media'],
        order: {
          message: { createAt: 'DESC' },
          sortOrder: 'ASC',
        },
        skip,
        take: limit,
      });

      return {
        medias: attachments.map((attachment) => ({
          publicId: attachment.media.publicId,
          secureUrl: attachment.media.secureUrl,
          type: attachment.media.resourceType?.toUpperCase() ?? 'MEDIA',
          messageId: attachment.message.id,
          senderId: attachment.message.sender.id,
          createAt: attachment.message.createAt.toISOString(),
        })),
        meta: {
          totalItems,
          itemCount: attachments.length,
          itemsPerPage: limit,
          totalPages: Math.ceil(totalItems / limit),
          currentPage: page,
        },
      };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_CONVERSATION_MEDIAS_FAILED',
        'Failed to retrieve conversation medias',
      );
    }
  }

  async recallMessage(userId: string, messageId: string) {
    try {
      const message = await this.messageRepository.findOne({
        where: { id: messageId },
        relations: ['sender', 'conversation'],
      });
      if (!message) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'MESSAGE_NOT_FOUND',
          'Message not found',
        );
      }
      if (message.sender.id !== userId) {
        throw new CustomException(
          HttpStatus.FORBIDDEN,
          'FORBIDDEN',
          'Cannot recall this message',
        );
      }

      message.isRecall = true;
      message.text = null;
      await this.messageRepository.save(message);

      return {
        id: message.id,
        isRecall: true,
      };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'RECALL_MESSAGE_FAILED',
        'Failed to recall message',
      );
    }
  }

  async getMessageContext(
    userId: string,
    conversationId: string,
    messageId: string,
  ) {
    try {
      await this.conversationsService.ensureParticipant(conversationId, userId);

      const targetMessage = await this.messageRepository.findOne({
        where: { id: messageId, conversation: { id: conversationId } },
        relations: ['sender', 'attachments', 'attachments.media'],
      });
      if (!targetMessage) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'MESSAGE_NOT_FOUND',
          'Message not found',
        );
      }

      const olderMessages = await this.messageRepository.find({
        where: {
          conversation: { id: conversationId },
          createAt: LessThan(targetMessage.createAt),
        },
        relations: ['sender', 'attachments', 'attachments.media'],
        order: { createAt: 'DESC' },
        take: 15,
      });

      const newerMessages = await this.messageRepository.find({
        where: {
          conversation: { id: conversationId },
          createAt: MoreThan(targetMessage.createAt),
        },
        relations: ['sender', 'attachments', 'attachments.media'],
        order: { createAt: 'ASC' },
        take: 15,
      });

      const allMessages = [
        ...newerMessages.reverse(),
        targetMessage,
        ...olderMessages,
      ];

      const replyIds = [...new Set(allMessages.map(m => m.replyToMessageId).filter(id => id))] as string[];
      let repliedMessagesMap = new Map<string, MessageEntity>();

      if (replyIds.length > 0) {
        const repliedMessages = await this.messageRepository.find({
          where: { id: In(replyIds) },
          relations: ['sender']
        });
        repliedMessagesMap = new Map(repliedMessages.map(m => [m.id, m]));
      }

      return {
        messages: allMessages.map((message) => 
          this.toMessageResponse(message, repliedMessagesMap.get(message.replyToMessageId ?? ''))
        ),
      };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_MESSAGE_CONTEXT_FAILED',
        'Failed to retrieve message context',
      );
    }
  }

  async markMessagesAsRead(conversationId: string, currentUserId: string) {
    try {
      // Đánh dấu tất cả các tin nhắn của ĐỐI PHƯƠNG trong conversation này là đã đọc
      const updateResult = await this.messageRepository
        .createQueryBuilder()
        .update(MessageEntity)
        .set({ isRead: true })
        .where('conversationId = :conversationId', { conversationId })
        .andWhere('senderId != :currentUserId', { currentUserId })
        .andWhere('isRead = false')
        .execute();

      return updateResult.affected ?? 0;
    } catch (error) {
      this.rethrowOrWrap(error, 'MARK_READ_FAILED', 'Failed to mark messages as read');
    }
  }

  private toMessageResponse(message: MessageEntity, repliedMessage?: MessageEntity) {
    const sortedAttachments = [...(message.attachments ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    return {
      id: message.id,
      type: message.type,
      text: message.isRecall ? '' : (message.text ?? ''),
      isRecall: message.isRecall,
      isRead: message.isRead,
      createAt: message.createAt.toISOString(),
      replyToMessage: repliedMessage ? {
        id: repliedMessage.id,
        type: repliedMessage.type,
        text: repliedMessage.isRecall ? 'Tin nhắn đã bị thu hồi' : (repliedMessage.text ?? ''),
        isRecall: repliedMessage.isRecall,
        sender: {
          id: repliedMessage.sender?.id,
          displayName: repliedMessage.sender?.displayName?.trim() || repliedMessage.sender?.username || 'Người dùng',
        }
      } : null,
      sender: {
        id: message.sender.id,
        displayName:
          message.sender.displayName?.trim() || message.sender.username,
        avatarUrl: message.sender.avatarUrl ?? null,
      },
      media: sortedAttachments.map((attachment) => ({
        publicId: attachment.media.publicId,
        secureUrl: attachment.media.secureUrl,
        type: attachment.media.isAudio ? 'AUDIO' : (attachment.media.resourceType?.toUpperCase() ?? 'MEDIA'),
      })),
    };
  }

  private rethrowOrWrap(error: unknown, code: string, message: string): never {
    if (error instanceof CustomException) {
      throw error;
    }

    const stack = error instanceof Error ? error.stack : String(error);
    this.logger.error(code, stack);
    throw new CustomException(HttpStatus.INTERNAL_SERVER_ERROR, code, message);
  }
}
