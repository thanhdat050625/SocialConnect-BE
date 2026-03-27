import {
  Body,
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
} from '@nestjs/common';
import { Request } from 'express';
import { EUserRole } from '../../core/entities/enum.entity';
import { JwtAuthGuard, RolesGuard } from '../../core/security/jwt/jwt-auth.guard';
import { Roles } from '../../core/security/jwt/roles.decorator';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserService } from './users.service';
import { AddFriendDto } from './dto/add-friend.dto';

type JwtRequest = Request & { user: { sub: string } };

@Controller('users')
export class UsersController {
  constructor(private readonly userService: UserService) {}

  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  @Patch('me')
  async updateMe(@Req() req: JwtRequest, @Body() payload: UpdateUserDto) {
    return this.userService.updateUser(req.user.sub, payload);
  }

  @UseGuards(JwtAuthGuard)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }))
  @Post('me/friends')
  async addFriend(@Req() req: JwtRequest, @Body() payload: AddFriendDto) {
    return this.userService.addFriend(req.user.sub, payload);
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
  async acceptFriendRequest(@Req() req: JwtRequest, @Param('friendId') friendId: string) {
    return this.userService.acceptFriendRequest(req.user.sub, friendId);
  }

  @UseGuards(JwtAuthGuard)
  @Delete('me/friends/requests/:friendId/reject')
  async rejectFriendRequest(@Req() req: JwtRequest, @Param('friendId') friendId: string) {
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

}
