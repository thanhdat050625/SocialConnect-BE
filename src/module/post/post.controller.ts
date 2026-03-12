import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CreatePostDto } from './dto/post.dto';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { PostService } from './post.service';

@Controller('posts')
export class PostController {
  constructor(private readonly postService: PostService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async createPost(@Body() dto: CreatePostDto) {
    return this.postService.createPost(dto);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getPost(@Param('id') id: string) {
    return this.postService.getPostById(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get('user/:userId')
  async getPostsByUser(@Param('userId') userId: string) {
    return this.postService.getPostsByUserId(userId);
  }
}
