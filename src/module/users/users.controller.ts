import {
  Body,
  Controller,
  Post,
  Patch,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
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
}