/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable prettier/prettier */
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, Brackets } from 'typeorm';
import { ConversationParticipantEntity } from '../../core/entities/conversation-participant.entity';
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
    @InjectRepository(ConversationParticipantEntity)
    private readonly conversationParticipantRepository: Repository<ConversationParticipantEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
  ) { }

  async getMyConversations(userId: string) {
    try {
      const conversations = await this.conversationRepository
        .createQueryBuilder('conversation')
        .leftJoinAndSelect('conversation.participants', 'participant')
        .leftJoinAndSelect('participant.user', 'participantUser')
        .innerJoin('conversation.participants', 'self', 'self.userId = :userId', { userId })
        .orderBy('conversation.updateAt', 'DESC')
        .getMany();

      const lastMessageIds = conversations
        .map((item) => item.lastMessageId)
        .filter((id): id is string => Boolean(id));
      const lastMessages = lastMessageIds.length
        ? await this.messageRepository.find({
          where: { id: In(lastMessageIds) },
          relations: ['sender', 'attachments', 'attachments.media'],
        })
        : [];
      const messageMap = new Map(
        lastMessages.map((message) => [message.id, message]),
      );

      return conversations.map(conversation => {
        const lastMessage = conversation.lastMessageId ? messageMap.get(conversation.lastMessageId) : undefined;
        const selfParticipant = conversation.participants.find(participant => participant.userId === userId);
        return {
          id: conversation.id,
          createAt: conversation.createAt,
          updateAt: conversation.updateAt,
          unreadCount: selfParticipant?.unreadCount ?? 0,
          participants: conversation.participants.map(participant => ({
            id: participant.user.id,
            displayName: participant.user.displayName?.trim() || participant.user.username,
            username: participant.user.username,
            avatarUrl: participant.user.avatarUrl ?? null,
            isOnline: Boolean(participant.user.isOnline),
            unreadCount: participant.unreadCount,
          })),
          lastMessage: lastMessage
            ? {
              id: lastMessage.id,
              type: lastMessage.type,
              text: lastMessage.isRecall ? '' : (lastMessage.text ?? ''),
              isRecall: lastMessage.isRecall,
              createAt: lastMessage.createAt,
              sender: {
                id: lastMessage.sender.id,
                displayName:
                  lastMessage.sender.displayName?.trim() ||
                  lastMessage.sender.username,
                avatarUrl: lastMessage.sender.avatarUrl ?? null,
              },
              media: [...(lastMessage.attachments ?? [])]
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map(attachment => ({
                  publicId: attachment.media.publicId,
                  secureUrl: attachment.media.secureUrl,
                  type: attachment.media.isAudio ? 'AUDIO' : (attachment.media.resourceType?.toUpperCase() ?? 'MEDIA'),
                })),
            }
            : null,
        };
      });
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'GET_CONVERSATIONS_FAILED',
        'Failed to retrieve conversations',
      );
    }
  }

  async getConversationById(conversationId: string, userId: string) {
    try {
      const conversation = await this.conversationRepository
        .createQueryBuilder('conversation')
        .leftJoinAndSelect('conversation.participants', 'participant')
        .leftJoinAndSelect('participant.user', 'participantUser')
        .innerJoin('conversation.participants', 'self', 'self.userId = :userId AND self.conversationId = :conversationId', { userId, conversationId })
        .where('conversation.id = :conversationId', { conversationId })
        .getOne();

      if (!conversation) {
        return null;
      }

      let lastMessage: MessageEntity | null = null;
      if (conversation.lastMessageId) {
        lastMessage = await this.messageRepository.findOne({
          where: { id: conversation.lastMessageId },
          relations: ['sender', 'attachments', 'attachments.media'],
        });
      }

      const selfParticipant = conversation.participants.find(
        (participant) => participant.userId === userId,
      );

      return {
        id: conversation.id,
        createAt: conversation.createAt,
        updateAt: conversation.updateAt,
        unreadCount: selfParticipant?.unreadCount ?? 0,
        participants: conversation.participants.map(participant => ({
          id: participant.user.id,
          displayName: participant.user.displayName?.trim() || participant.user.username,
          username: participant.user.username,
          avatarUrl: participant.user.avatarUrl ?? null,
          isOnline: Boolean(participant.user.isOnline),
          unreadCount: participant.unreadCount,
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
            media: [...(lastMessage.attachments ?? [])]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map(attachment => ({
                publicId: attachment.media.publicId,
                secureUrl: attachment.media.secureUrl,
                type: attachment.media.isAudio ? 'AUDIO' : (attachment.media.resourceType?.toUpperCase() ?? 'MEDIA'),
              })),
          }
          : null,
      };
    } catch (error) {
      this.rethrowOrWrap(error, 'GET_CONVERSATION_BY_ID_FAILED', 'Failed to retrieve conversation by ID');
    }
  }

  async getParticipantIds(conversationId: string, excludeUserId?: string): Promise<string[]> {
    const query = this.conversationParticipantRepository
      .createQueryBuilder('participant')
      .select('participant.userId', 'userId')
      .where('participant.conversationId = :conversationId', { conversationId });

    if (excludeUserId) {
      query.andWhere('participant.userId != :excludeUserId', { excludeUserId });
    }

    const rows = await query.getRawMany<{ userId: string }>();

    return rows.map(row => row.userId);
  }

  async createConversation(userId: string, dto: CreateConversationDto) {
    try {
      const dedupedParticipantIds = [
        ...new Set(dto.participantIds.filter((id) => id && id !== userId)),
      ];
      if (dedupedParticipantIds.length === 0) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'INVALID_PARTICIPANTS',
          'At least one participant is required',
        );
      }

      // Reuse existing 1-1 conversation if both participants already exist there.
      if (dedupedParticipantIds.length === 1) {
        const allMyConversations = await this.conversationRepository
          .createQueryBuilder('conversation')
          .leftJoinAndSelect('conversation.participants', 'participant')
          .innerJoin('conversation.participants', 'self', 'self.userId = :userId', { userId })
          .getMany();

        const peerId = dedupedParticipantIds[0];
        const existingConversation = allMyConversations.find(
          (conversation) =>
            conversation.participants.length === 2 &&
            conversation.participants.some(participant => participant.userId === userId) &&
            conversation.participants.some(participant => participant.userId === peerId),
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
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'PARTICIPANT_NOT_FOUND',
          'One or more participants do not exist',
        );
      }

      const newConversation = this.conversationRepository.create({
        participants: participantUsers.map(user =>
          this.conversationParticipantRepository.create({
            userId: user.id,
            user,
          }),
        ),
      });
      const savedConversation =
        await this.conversationRepository.save(newConversation);

      return {
        id: savedConversation.id,
        reused: false,
      };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'CREATE_CONVERSATION_FAILED',
        'Failed to create conversation',
      );
    }
  }

  async hideConversation(userId: string, conversationId: string) {
    try {
      const conversation = await this.conversationRepository.findOne({
        where: { id: conversationId },
        relations: ['participants'],
      });
      if (!conversation) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'CONVERSATION_NOT_FOUND',
          'Conversation not found',
        );
      }

      if (!conversation.participants.some(participant => participant.userId === userId)) {
        throw new CustomException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You are not in this conversation');
      }

      await this.conversationParticipantRepository.delete({
        conversationId,
        userId,
      });

      const remainingParticipants = await this.conversationParticipantRepository.count({
        where: { conversationId },
      });
      if (remainingParticipants === 0) {
        await this.conversationRepository.remove(conversation);
        return { hidden: true, deleted: true };
      }

      return { hidden: true, deleted: false };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'HIDE_CONVERSATION_FAILED',
        'Failed to hide conversation',
      );
    }
  }

  async deleteConversation(userId: string, conversationId: string) {
    try {
      const conversation = await this.conversationRepository.findOne({
        where: { id: conversationId },
        relations: ['participants'],
      });
      if (!conversation) {
        throw new CustomException(
          HttpStatus.NOT_FOUND,
          'CONVERSATION_NOT_FOUND',
          'Conversation not found',
        );
      }

      if (!conversation.participants.some(participant => participant.userId === userId)) {
        throw new CustomException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You are not in this conversation');
      }

      await this.conversationRepository.remove(conversation);
      return { deleted: true };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'DELETE_CONVERSATION_FAILED',
        'Failed to delete conversation',
      );
    }
  }

  async ensureParticipant(
    conversationId: string,
    userId: string,
  ): Promise<ConversationEntity> {
    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: ['participants'],
    });

    if (!conversation) {
      throw new CustomException(
        HttpStatus.NOT_FOUND,
        'CONVERSATION_NOT_FOUND',
        'Conversation not found',
      );
    }
    if (!conversation.participants.some(participant => participant.userId === userId)) {
      throw new CustomException(HttpStatus.FORBIDDEN, 'FORBIDDEN', 'You are not in this conversation');
    }

    return conversation;
  }

  async markLastMessage(conversationId: string, messageId: string, senderId: string): Promise<void> {
    await this.conversationRepository
      .createQueryBuilder()
      .update(ConversationEntity)
      .set({
        lastMessageId: messageId,
        updateAt: () => 'CURRENT_TIMESTAMP',
      })
      .where('id = :conversationId', { conversationId })
      .execute();

    await this.conversationParticipantRepository
      .createQueryBuilder()
      .update(ConversationParticipantEntity)
      .set({
        unreadCount: () => 'unreadCount + 1',
      })
      .where('conversationId = :conversationId', { conversationId })
      .andWhere('userId != :senderId', { senderId })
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

  async resetUnreadCount(conversationId: string, userId: string): Promise<void> {
    try {
      await this.conversationParticipantRepository.update(
        { conversationId, userId },
        { unreadCount: 0 }
      );
    } catch (error) {
      console.error('Lỗi khi reset unreadCount:', error);
      throw error;
    }
  }

  async searchConversations(userId: string, keyword: string) {
    if (!keyword || keyword.trim() === '') {
      return [];
    }

    const matchingConvos = await this.conversationRepository.createQueryBuilder('conv')
      .innerJoin('conv.participants', 'me')
      .innerJoin('conv.participants', 'other')
      .innerJoin('other.user', 'user')
      .where('me.userId = :userId', { userId })
      .andWhere('other.userId != :userId', { userId })
      .andWhere(new Brackets(qb => {
        qb.where('user.displayName LIKE :keyword', { keyword: `%${keyword}%` })
          .orWhere('user.username LIKE :keyword', { keyword: `%${keyword}%` })
          .orWhere('user.email LIKE :keyword', { keyword: `%${keyword}%` });
      }))
      .select('conv.id')
      .getMany();

    const conversationIds = matchingConvos.map(c => c.id);

    if (conversationIds.length === 0) {
      return [];
    }

    const conversations = await this.conversationRepository.find({
      where: { id: In(conversationIds) },
      relations: ['participants', 'participants.user'],
      order: { updateAt: 'DESC' },
    });

    const lastMessageIds = conversations
      .map(c => c.lastMessageId)
      .filter(id => id !== null);

    let messageMap = new Map<string, MessageEntity>();

    if (lastMessageIds.length > 0) {
      const messages = await this.messageRepository.find({
        where: { id: In(lastMessageIds) },
        relations: ['sender', 'attachments', 'attachments.media'],
      });
      messageMap = new Map(messages.map(m => [m.id, m]));
    }

    return conversations.map(conversation => {
      const lastMessage = conversation.lastMessageId ? messageMap.get(conversation.lastMessageId) : undefined;
      const selfParticipant = conversation.participants.find(participant => participant.userId === userId);

      return {
        id: conversation.id,
        createAt: conversation.createAt,
        updateAt: conversation.updateAt,
        unreadCount: selfParticipant?.unreadCount ?? 0,
        participants: conversation.participants.map(participant => ({
          id: participant.user.id,
          displayName: participant.user.displayName?.trim() || participant.user.username,
          username: participant.user.username,
          avatarUrl: participant.user.avatarUrl ?? null,
          isOnline: Boolean(participant.user.isOnline),
          unreadCount: participant.unreadCount,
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
            media: [...(lastMessage.attachments ?? [])]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map(attachment => ({
                publicId: attachment.media.publicId,
                secureUrl: attachment.media.secureUrl,
                type: attachment.media.isAudio ? 'AUDIO' : (attachment.media.resourceType?.toUpperCase() ?? 'MEDIA'),
              })),
          }
          : null,
      };
    });
  }
}
