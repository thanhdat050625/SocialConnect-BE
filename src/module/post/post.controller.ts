import { Body, Controller, DefaultValuePipe, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto } from './dto/post.dto';
import { EUserRole } from '../../core/entities/enum.entity';
import { JwtAuthGuard, RolesGuard } from '../../core/security/jwt/jwt-auth.guard';
import { Roles } from '../../core/security/jwt/roles.decorator';
import { PostService } from './post.service';

type JwtRequest = Request & { user?: { sub?: string; role?: EUserRole } };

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
    @Req() req: JwtRequest,
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
    @Query('includeHidden') includeHidden?: string,
  ) {
    const canViewHidden =
      includeHidden === 'true' && req.user?.role === EUserRole.ADMIN;
    return this.postService.getNewsFeed(after, limit, canViewHidden);
  }

  @UseGuards(JwtAuthGuard)
  @Get('user/:userId')
  async getPostsByUser(
    @Req() req: JwtRequest,
    @Param('userId') userId: string,
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
    @Query('includeHidden') includeHidden?: string,
  ) {
    const canViewHidden =
      includeHidden === 'true' && req.user?.role === EUserRole.ADMIN;
    return this.postService.getPostsByUserId(userId, after, limit, canViewHidden);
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

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Patch('admin/:postId/hide')
  async hidePostByAdmin(@Param('postId') postId: string) {
    return this.postService.hidePostByAdmin(postId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Patch('admin/:postId/show')
  async showPostByAdmin(@Param('postId') postId: string) {
    return this.postService.showPostByAdmin(postId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(EUserRole.ADMIN)
  @Delete('admin/:postId')
  async deletePostByAdmin(@Param('postId') postId: string) {
    return this.postService.deletePostByAdmin(postId);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async getPost(@Param('id') id: string) {
    return this.postService.getPostById(id);
  }
}
