/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable prettier/prettier */
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ConversationEntity } from '../../core/entities/conversation.entity';
import { MessageEntity } from '../../core/entities/message.entity';
import { UserEntity } from '../../core/entities/user.entity';
import { CustomException } from '../../core/exceptions/custom.exception';
import { CreateConversationDto } from './dto/create-conversation.dto';

@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepository: Repository<ConversationEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
  ) {}

  async getMyConversations(userId: string) {
    try {
      const conversations = await this.conversationRepository
        .createQueryBuilder('conversation')
        .leftJoinAndSelect('conversation.participants', 'participant')
        .leftJoin('conversation.participants', 'self', 'self.id = :userId', { userId })
        .where('self.id IS NOT NULL')
        .orderBy('conversation.updateAt', 'DESC')
        .getMany();

      const lastMessageIds = conversations.map(item => item.lastMessageId).filter((id): id is string => Boolean(id));
      const lastMessages = lastMessageIds.length
        ? await this.messageRepository.find({
            where: { id: In(lastMessageIds) },
            relations: ['sender', 'attachments', 'attachments.media'],
          })
        : [];
      const messageMap = new Map(lastMessages.map(message => [message.id, message]));

      return conversations.map(conversation => {
        const lastMessage = conversation.lastMessageId ? messageMap.get(conversation.lastMessageId) : undefined;
        return {
          id: conversation.id,
          createAt: conversation.createAt,
          updateAt: conversation.updateAt,
          unreadCount: conversation.unreadCount ?? 0,
          participants: conversation.participants.map(participant => ({
            id: participant.id,
            displayName: participant.displayName?.trim() || participant.username,
            username: participant.username,
            avatarUrl: participant.avatarUrl ?? null,
            isOnline: Boolean(participant.isOnline),
          })),
          lastMessage: lastMessage
            ? {
                id: lastMessage.id,
                type: lastMessage.type,
                text: lastMessage.isRecall ? '' : lastMessage.text ?? '',
                isRecall: lastMessage.isRecall,
                createAt: lastMessage.createAt,
                sender: {
                  id: lastMessage.sender.id,
                  displayName: lastMessage.sender.displayName?.trim() || lastMessage.sender.username,
                  avatarUrl: lastMessage.sender.avatarUrl ?? null,
                },
              }
            : null,
        };
      });
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_CONVERSATIONS_FAILED', 'Failed to retrieve conversations');
    }
  }

  async getParticipantIds(conversationId: string, excludeUserId?: string): Promise<string[]> {
    const query = this.conversationRepository
      .createQueryBuilder('conversation')
      .innerJoin('conversation.participants', 'participant')
      .select('participant.id', 'userId')
      .where('conversation.id = :conversationId', { conversationId });

    if (excludeUserId) {
      query.andWhere('participant.id != :excludeUserId', { excludeUserId });
    }

    const rows = await query.getRawMany<{ userId: string }>();
    
    return rows.map(row => row.userId);
  }

  async createConversation(userId: string, dto: CreateConversationDto) {
    try {
      const dedupedParticipantIds = [...new Set(dto.participantIds.filter(id => id && id !== userId))];
      if (dedupedParticipantIds.length === 0) {
        throw new CustomException(HttpStatus.BAD_REQUEST, 'INVALID_PARTICIPANTS', 'At least one participant is required');
      }

      // Reuse existing 1-1 conversation if both participants already exist there.
      if (dedupedParticipantIds.length === 1) {
        const allMyConversations = await this.conversationRepository
          .createQueryBuilder('conversation')
          .leftJoinAndSelect('conversation.participants', 'participant')
          .leftJoin('conversation.participants', 'self', 'self.id = :userId', { userId })
          .where('self.id IS NOT NULL')
          .getMany();

        const peerId = dedupedParticipantIds[0];
        const existingConversation = allMyConversations.find(
          conversation =>
            conversation.participants.length === 2 &&
            conversation.participants.some(participant => participant.id === userId) &&
            conversation.participants.some(participant => participant.id === peerId),
        );

        if (existingConversation) {
          return {
            id: existingConversation.id,
            reused: true,
          };
        }
      }

      const participantUsers = await this.userRepository.findBy({
        id: In([userId, ...dedupedParticipantIds]),
      });

      if (participantUsers.length !== dedupedParticipantIds.length + 1) {
        throw new CustomException(HttpStatus.BAD_REQUEST, 'PARTICIPANT_NOT_FOUND', 'One or more participants do not exist');
      }

      const newConversation = this.conversationRepository.create({
        participants: participantUsers,
      });
      const savedConversation = await this.conversationRepository.save(newConversation);

      return {
        id: savedConversation.id,
        reused: false,
      };
    } catch (error) {
      this.rethrowOrWrap(error, 'CREATE_CONVERSATION_FAILED', 'Failed to create conversation');
    }
  }

  async hideConversation(userId: string, conversationId: string) {
    try {
      const conversation = await this.conversationRepository.findOne({
        where: { id: conversationId },
        relations: ['participants'],
      });
      if (!conversation) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
      }

      if (!conversation.participants.some(participant => participant.id === userId)) {
        throw new CustomException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You are not in this conversation');
      }

      conversation.participants = conversation.participants.filter(participant => participant.id !== userId);
      if (conversation.participants.length === 0) {
        await this.conversationRepository.remove(conversation);
        return { hidden: true, deleted: true };
      }

      await this.conversationRepository.save(conversation);
      return { hidden: true, deleted: false };
    } catch (error) {
      this.rethrowOrWrap(error, 'HIDE_CONVERSATION_FAILED', 'Failed to hide conversation');
    }
  }

  async deleteConversation(userId: string, conversationId: string) {
    try {
      const conversation = await this.conversationRepository.findOne({
        where: { id: conversationId },
        relations: ['participants'],
      });
      if (!conversation) {
        throw new CustomException(HttpStatus.NOT_FOUND, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
      }

      if (!conversation.participants.some(participant => participant.id === userId)) {
        throw new CustomException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You are not in this conversation');
      }

      await this.conversationRepository.remove(conversation);
      return { deleted: true };
    } catch (error) {
      this.rethrowOrWrap(error, 'DELETE_CONVERSATION_FAILED', 'Failed to delete conversation');
    }
  }

  async ensureParticipant(conversationId: string, userId: string): Promise<ConversationEntity> {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['participants'],
    });

    if (!conversation) {
      throw new CustomException(HttpStatus.NOT_FOUND, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
    }
    if (!conversation.participants.some(participant => participant.id === userId)) {
      throw new CustomException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You are not in this conversation');
    }

    return conversation;
  }

  async markLastMessage(conversationId: string, messageId: string): Promise<void> {
    await this.conversationRepository
      .createQueryBuilder()
      .update(ConversationEntity)
      .set({
        lastMessageId: messageId,
        updateAt: () => 'CURRENT_TIMESTAMP',
        unreadCount: () => 'unreadCount + 1',
      })
      .where('id = :conversationId', { conversationId })
      .execute();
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
