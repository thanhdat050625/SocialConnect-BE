import {
  Body,
  Controller,
  Param,
  Post,
  Patch,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
  Get,
  Delete
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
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

  @UseGuards(JwtAuthGuard)
  @Get(':userId')
  async getUserProfile(@Req() req: JwtRequest, @Param('userId') targetUserId: string) {
    if (req.user.sub === targetUserId) {
      return this.userService.getMeProfileById(req.user.sub);
    }
    return this.userService.getOtherUserProfileById(targetUserId, req.user.sub);
  }

}
