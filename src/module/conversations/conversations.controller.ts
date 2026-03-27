import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { ConversationsService } from './conversations.service';

type JwtRequest = Request & { user?: { sub?: string } };

@Controller('conversations')
@UseGuards(JwtAuthGuard)
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) { }

  @Get()
  async getMyConversations(@Req() req: JwtRequest) {
    return this.conversationsService.getMyConversations(req.user?.sub ?? '');
  }

  @Post()
  async createConversation(
    @Req() req: JwtRequest,
    @Body() dto: CreateConversationDto,
  ) {
    return this.conversationsService.createConversation(
      req.user?.sub ?? '',
      dto,
    );
  }

  @Patch(':id/hide')
  async hideConversation(
    @Req() req: JwtRequest,
    @Param('id') conversationId: string,
  ) {
    return this.conversationsService.hideConversation(
      req.user?.sub ?? '',
      conversationId,
    );
  }

  @Delete(':id')
  async deleteConversation(
    @Req() req: JwtRequest,
    @Param('id') conversationId: string,
  ) {
    return this.conversationsService.deleteConversation(
      req.user?.sub ?? '',
      conversationId,
    );
  }

  @Get('search/:keyword')
  async searchConversations(@Req() req: JwtRequest, @Param('keyword') keyword: string) {
    const result = await this.conversationsService.searchConversations(req.user?.sub ?? '', keyword);
    console.log(result);
    return result;
  }
}
