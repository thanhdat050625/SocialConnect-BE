import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Patch,
  Param,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { NotificationsService } from './notifications.service';

type JwtRequest = Request & { user: { sub: string } };

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMyNotifications(
    @Req() req: JwtRequest,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('offset', new DefaultValuePipe(0), ParseIntPipe) offset: number,
    @Query('isRead') isRead?: string,
  ) {
    const parsedIsRead =
      isRead === undefined ? undefined : isRead.toLowerCase() === 'true';

    return this.notificationsService.getMyNotifications(
      req.user.sub,
      limit,
      offset,
      parsedIsRead,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':notificationId/read')
  async markAsRead(
    @Req() req: JwtRequest,
    @Param('notificationId', ParseIntPipe) notificationId: number,
  ) {
    return this.notificationsService.markAsRead(notificationId, req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('unseen-count')
  async getUnseenCount(@Req() req: JwtRequest) {
    return this.notificationsService.getUnseenCount(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('seen')
  async markAllAsSeen(@Req() req: JwtRequest) {
    return this.notificationsService.markAllAsSeen(req.user.sub);
  }
}
