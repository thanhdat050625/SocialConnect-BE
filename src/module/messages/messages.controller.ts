import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { GetMessagesDto } from './dto/get-messages.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { MessagesService } from './messages.service';

type JwtRequest = Request & { user?: { sub?: string } };

@Controller('messages')
@UseGuards(JwtAuthGuard)
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  @Get(':conversationId')
  async getMessages(
    @Req() req: JwtRequest,
    @Param('conversationId') conversationId: string,
    @Query() query: GetMessagesDto,
  ) {
    return this.messagesService.getMessages(
      req.user?.sub ?? '',
      conversationId,
      query,
    );
  }

  @Get(':conversationId/medias')
  async getConversationMedias(
    @Req() req: JwtRequest,
    @Param('conversationId') conversationId: string,
    @Query() query: GetMessagesDto,
  ) {
    return this.messagesService.getConversationMedias(
      req.user?.sub ?? '',
      conversationId,
      query,
    );
  }

  @Get(':conversationId/context/:messageId')
  async getMessageContext(
    @Req() req: JwtRequest,
    @Param('conversationId') conversationId: string,
    @Param('messageId') messageId: string,
  ) {
    return this.messagesService.getMessageContext(
      req.user?.sub ?? '',
      conversationId,
      messageId,
    );
  }

  @Post()
  async sendMessage(@Req() req: JwtRequest, @Body() dto: SendMessageDto) {
    return this.messagesService.sendMessage(req.user?.sub ?? '', dto);
  }

  @Patch(':id/recall')
  async recallMessage(@Req() req: JwtRequest, @Param('id') messageId: string) {
    return this.messagesService.recallMessage(req.user?.sub ?? '', messageId);
  }
}
