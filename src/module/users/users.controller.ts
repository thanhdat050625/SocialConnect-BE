import {
  Body,
  Controller,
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
}