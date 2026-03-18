import { Body, Controller, DefaultValuePipe, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto } from './dto/post.dto';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { PostService } from './post.service';

type JwtRequest = Request & { user?: { sub?: string } };

@Controller('posts')
export class PostController {
  constructor(private readonly postService: PostService) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async createPost(@Body() dto: CreatePostDto, @Req() req: JwtRequest) {
    return this.postService.createPost(dto, req.user?.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get('newsfeed')
  async getNewsFeed(
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    return this.postService.getNewsFeed(after, limit);
  }

  @UseGuards(JwtAuthGuard)
  @Get('user/:userId')
  async getPostsByUser(
    @Param('userId') userId: string,
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    return this.postService.getPostsByUserId(userId, after, limit);
  }

  @UseGuards(JwtAuthGuard)
  @Get('saved')
  async getSavedPosts(
    @Req() req: JwtRequest,
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    return this.postService.getSavedPosts(req.user?.sub ?? '', after, limit);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':postId/comments')
  async getPostComments(
    @Param('postId') postId: string,
    @Query('page', new DefaultValuePipe(0), ParseIntPipe) page: number,
    @Query('size', new DefaultValuePipe(20), ParseIntPipe) size: number,
  ) {
    return this.postService.getPostComments(postId, page, size);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':postId/comments')
  @HttpCode(HttpStatus.CREATED)
  async createComment(
    @Param('postId') postId: string,
    @Body() dto: CreateCommentDto,
    @Req() req: JwtRequest,
  ): Promise<void> {
    await this.postService.createComment(postId, req.user?.sub ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':postId/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async likePost(@Param('postId') postId: string, @Req() req: JwtRequest): Promise<void> {
    await this.postService.toggleLike(postId, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post(':postId/save')
  @HttpCode(HttpStatus.OK)
  async savePost(@Param('postId') postId: string, @Req() req: JwtRequest) {
    return this.postService.toggleSave(postId, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post(':postId/share')
  @HttpCode(HttpStatus.OK)
  async sharePost(@Param('postId') postId: string, @Req() req: JwtRequest) {
    return this.postService.sharePost(postId, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getPost(@Param('id') id: string) {
    return this.postService.getPostById(id);
  }
}
