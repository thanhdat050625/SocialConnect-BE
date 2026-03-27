/* eslint-disable @typescript-eslint/await-thenable */
/* eslint-disable prettier/prettier */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ENV_VARS } from 'src/constants/env.constants';
import { WebsocketsService } from './websockets.service';
import { ConversationsService } from '../conversations/conversations.service';
import { MessagesService } from '../messages/messages.service';
import { Throttle } from '@nestjs/throttler';
import { EMessageType } from 'src/core/entities/enum.entity';
import { SendMessageDto } from '../messages/dto/send-message.dto';

@WebSocketGateway({ cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(
    private jwtService: JwtService,
    private configService: ConfigService,
    private websocketsService: WebsocketsService,
    private messagesService: MessagesService,
    private conversationsService: ConversationsService,
  ) { }

  // Connect websocket
  async handleConnection(client: Socket) {
    console.log(`[WebSocket] Có thiết bị đang cố kết nối: ${client.id}`);
    try {
      // Checktoken
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.split(' ')[1];
      if (!token) return client.disconnect();

      // Get userId from access token
      const payload = this.jwtService.verify(token, {
        secret: this.configService.get<string>(ENV_VARS.JWT_SECRET),
      });
      const userId = payload.sub;
      client.data.userId = userId;

      await this.websocketsService.handleUserOnline(userId, client.id);
      console.log(`${userId} đã online`);

      // Emit event
      client.emit('connected', { success: true, userId: userId });
      client.broadcast.emit('user_online', { userId: userId });

      const currentOnlineUsers = await this.websocketsService.getOnlineUsers();
      client.emit('online_users_list', currentOnlineUsers);
    } catch (error) {
      client.disconnect();
    }
  }

  // Disconnect websocket
  async handleDisconnect(client: Socket) {
    const disconnectedUserId = await this.websocketsService.handleUserOffline(
      client.id,
    );

    // Emit event
    if (disconnectedUserId) {
      this.server.emit('user_offline', {
        userId: disconnectedUserId,
        lastActiveAt: new Date(),
      });
    }
  }

  // Typing
  @SubscribeMessage('typing')
  @Throttle({ default: { limit: 10, ttl: 1000 } })
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string; isTyping: boolean },
  ) {
    if (payload.isTyping)
      console.log(client.id + ' dang typing')
    else
      console.log(client.id + ' dừng typing')

    const senderId = client.data.userId;
    // eslint-disable-next-line prettier/prettier
    const receiverIds = await this.conversationsService.getParticipantIds(payload.conversationId, senderId);
    receiverIds.forEach((receiverId) => {
      const socketId = this.websocketsService.getSocketId(receiverId);
      if (socketId) {
        this.server.to(socketId).emit('is_typing', {
          conversationId: payload.conversationId,
          userId: senderId,
          isTyping: payload.isTyping,
        });
      }
    });
  }

  // Send message
  @SubscribeMessage('send_message')
  @Throttle({ default: { limit: 10, ttl: 1000 } })
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody()
    payload: {
      conversationId: string;
      content?: string;
      type: EMessageType;
      mediaId?: string;
      temporaryId?: string;
      replyToId?: string;
    },
  ) {
    const senderId = client.data.userId;
    console.log(senderId + ' da gui tin nhan: ' + payload.content);

    const savedMessage = await this.messagesService.sendMessage(senderId, {
      conversationId: payload.conversationId,
      text: payload.content,
      type: payload.type,
      mediaPublicIds: payload.mediaId ? [payload.mediaId] : [],
      replyToMessageId: payload.replyToId,
    });

    const receiverIds = await this.conversationsService.getParticipantIds(
      payload.conversationId,
      senderId,
    );

    for (const receiverId of receiverIds) {
      const socketId = this.websocketsService.getSocketId(receiverId);
      if (socketId) {
        const updatedConversation = await this.conversationsService.getConversationById(
          payload.conversationId,
          receiverId
        );
        this.server.to(socketId).emit('new_message', {
          conversationId: payload.conversationId,
          message: savedMessage,
          conversation: updatedConversation
        });
      } else {
        // this.fcmService.sendNotification(receiverId, ...);
      }
    };

    client.emit('message_sent_success', {
      temporaryId: payload.temporaryId,
      message: savedMessage,
    });
  }

  // Revoke message
  @SubscribeMessage('revoke_message')
  @Throttle({ default: { limit: 10, ttl: 1000 } })
  async handleRevokeMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { messageId: string; conversationId: string },
  ) {
    const senderId = client.data.userId;

    const revokedMessage = await this.messagesService.recallMessage(senderId, payload.messageId);

    if (revokedMessage) {
      const receiverIds = await this.conversationsService.getParticipantIds(
        payload.conversationId,
        senderId,
      );

      receiverIds.forEach((receiverId) => {
        const socketId = this.websocketsService.getSocketId(receiverId);
        if (socketId) {
          this.server.to(socketId).emit('message_revoked', {
            messageId: payload.messageId,
            conversationId: payload.conversationId,
          });
        }
      });
    }
  }

  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { conversationId: string },
  ) {
    try {
      const { conversationId } = payload;
      const userId = this.websocketsService.getUserIdBySocketId(client.id)
      if (!userId) return;

      if (userId && conversationId) {
        await this.conversationsService.resetUnreadCount(conversationId, userId);
        await this.messagesService.markMessagesAsRead(conversationId, userId);

        client.emit('unread_count_updated', { conversationId, unreadCount: 0 });

        // 2. Emit cho NHỮNG NGƯỜI CÒN LẠI trong box để họ biết tin nhắn họ gửi đã được đọc
        const receiverIds = await this.conversationsService.getParticipantIds(
          conversationId,
          userId,
        );

        receiverIds.forEach((receiverId) => {
          const socketId = this.websocketsService.getSocketId(receiverId);
          if (socketId) {
            this.server.to(socketId).emit('messages_read', {
              conversationId,
              userId, // ID người vừa đọc
              timestamp: new Date().toISOString(),
            });
          }
        });
        console.log(`[WebSocket] User ${userId} đã đọc tin nhắn trong box ${conversationId}`);
      }
    } catch (error) {
      console.error('[WebSocket] Lỗi khi xử lý mark_read:', error);
    }
  }
}
