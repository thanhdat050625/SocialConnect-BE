import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UsePipes,
  UseGuards,
  ValidationPipe,
  Logger,
} from '@nestjs/common';
import { ENotiSourceType, ENotiType } from '../../core/entities/enum.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Request } from 'express';
import { EUserRole } from '../../core/entities/enum.entity';
import { JwtAuthGuard, RolesGuard } from '../../core/security/jwt/jwt-auth.guard';
import { Roles } from '../../core/security/jwt/roles.decorator';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './users.service';
import { AddFriendDto } from './dto/add-friend.dto';
import { ChangePasswordDto } from './dto/change-password.dto';



type JwtRequest = Request & { user: { sub: string } };

@Controller('users')
export class UsersController {
  private readonly logger = new Logger(UsersController.name);

  constructor(
    private readonly userService: UserService,
    private readonly notificationsService: NotificationsService,
  ) { }

  @UseGuards(JwtAuthGuard)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  @Patch('me')
  async updateMe(@Req() req: JwtRequest, @Body() payload: UpdateUserDto) {
    return this.userService.updateUser(req.user.sub, payload);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe(@Req() req: JwtRequest) {
    return this.userService.getMeProfileById(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  @Patch('me/change-password')
  async changePassword(
    @Req() req: JwtRequest,
    @Body() payload: ChangePasswordDto,
  ) {
    return this.userService.changePasswordByUserId(
      req.user.sub,
      payload.newPassword,
      payload.confirmPassword,
    );
  }

  @UseGuards(JwtAuthGuard)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  @Post('me/friends')
  async addFriend(@Req() req: JwtRequest, @Body() payload: AddFriendDto) {
    const [result, sender] = await Promise.all([
      this.userService.addFriend(req.user.sub, payload),
      this.userService.getUserById(req.user.sub),
    ]);

    const requestId = result?.data?.requestId;
    if (!requestId) {
      throw new ConflictException(
        'Friend request id not found after creating request',
      );
    }

    try {
      const senderName =
        sender.displayName?.trim() || sender.username || 'Một người dùng';

      await this.notificationsService.createNotification({
        userId: payload.friendId,
        type: ENotiType.FRIEND_REQUEST,
        sourceType: ENotiSourceType.FRIEND_REQUEST,
        sourceId: requestId,
        content: `${senderName} đã gửi cho bạn một lời mời kết bạn`,
        url: '/friends/requests',
        metadata: {
          fromUserId: req.user.sub,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to create notification for friend request ${requestId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/friends/requests')
  async getFriendRequests(@Req() req: JwtRequest) {
    return this.userService.getListAddFriendRequests(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/friends')
  async getMyFriends(@Req() req: JwtRequest) {
    return this.userService.getFriendsByUserId(req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':userId/friends')
  async getUserFriends(@Param('userId') userId: string) {
    return this.userService.getFriendsByUserId(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me/friends/requests/:friendId/accept')
  async acceptFriendRequest(@Req() req: JwtRequest, @Param('friendId') friendId: string,) {
    const [result, sender] = await Promise.all([
      this.userService.acceptFriendRequest(req.user.sub, friendId),
      this.userService.getUserById(req.user.sub),
    ]);

    try {
      const senderName =
        sender.displayName?.trim() || sender.username;

      await this.notificationsService.createNotification({
        userId: friendId,
        type: ENotiType.FRIEND_ACCEPT,
        sourceType: ENotiSourceType.FRIEND_REQUEST,
        sourceId: friendId,
        content: `${senderName} đã chấp nhận lời mời kết bạn của bạn`,
        url: `/users/${req.user.sub}`,
        metadata: {
          fromUserId: req.user.sub,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to create notification for friend request ${friendId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return result;
  }

  @UseGuards(JwtAuthGuard)
  @Delete('me/friends/requests/:friendId/reject')
  async rejectFriendRequest(
    @Req() req: JwtRequest,
    @Param('friendId') friendId: string,
  ) {
    return this.userService.rejectFriendRequest(req.user.sub, friendId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Patch('admin/:userId/lock')
  async lockUser(@Param('userId') userId: string) {
    return this.userService.lockUser(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Patch('admin/:userId/unlock')
  async unlockUser(@Param('userId') userId: string) {
    return this.userService.unlockUser(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Delete('admin/:userId')
  async deleteUserByAdmin(@Param('userId') userId: string) {
    return this.userService.deleteUser(userId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Get('admin/list')
  async getAdminManageableUsers(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    const parsedLimitRaw = Number.isFinite(Number(limit)) ? Number(limit) : 100;
    const parsedOffsetRaw = Number.isFinite(Number(offset)) ? Number(offset) : 0;
    const parsedLimit = Math.max(1, Math.min(parsedLimitRaw, 500));
    const parsedOffset = Math.max(0, parsedOffsetRaw);
    return this.userService.getAdminManageableUsers(parsedLimit, parsedOffset);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':userId')
  async getUserProfile(@Req() req: JwtRequest, @Param('userId') targetUserId: string) {
    if (req.user.sub === targetUserId) {
      return this.userService.getMeProfileById(req.user.sub);
    }
    return this.userService.getOtherUserProfileById(targetUserId, req.user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('me/friends/:friendId')
  async deleteFriend(@Req() req: JwtRequest, @Param('friendId') friendId: string) {
    return this.userService.deleteFriend(req.user.sub, friendId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('me/friends/requests/:friendId/cancel')
  async cancelFriendRequest(
    @Req() req: JwtRequest,
    @Param('friendId') friendId: string,
  ) {
    return this.userService.cancelFriendRequest(req.user.sub, friendId);
  }
}
