import { Body, Controller, DefaultValuePipe, Logger, Delete, Get, HttpCode, HttpStatus, Param, ParseIntPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto, SharePostDto, UpdatePostDto } from './dto/post.dto';
import { EUserRole } from '../../core/entities/enum.entity';
import { JwtAuthGuard, RolesGuard } from '../../core/security/jwt/jwt-auth.guard';
import { Roles } from '../../core/security/jwt/roles.decorator';
import { PostService } from './post.service';
import { UserService } from '../users/users.service';
import {
  ENotiSourceType,
  ENotiType,
  EPostVisibility,
} from 'src/core/entities/enum.entity';
import { NotificationsService } from '../notifications/notifications.service';

type JwtRequest = Request & { user?: { sub?: string; role?: EUserRole } };

@Controller('posts')
export class PostController {
  private readonly logger = new Logger(PostController.name);

  constructor(
    private readonly postService: PostService,
    private readonly userService: UserService,
    private readonly notificationsService: NotificationsService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post()
  async createPost(@Body() dto: CreatePostDto, @Req() req: JwtRequest) {
    const [result, sender] = await Promise.all([
      this.postService.createPost(dto, req.user?.sub ?? ''),
      this.userService.getUserById(req.user?.sub ?? ''),
    ]);

    const postId = result?.postId;
    if (!postId) {
      throw new Error('Post ID not found after creating post');
    }

    try {
      const senderName =
        sender.displayName?.trim() || sender.username || 'Một người dùng';

      const normalizedVisibility = dto.visibility?.trim().toUpperCase();
      const visibility =
        normalizedVisibility === EPostVisibility.PRIVATE
          ? EPostVisibility.PRIVATE
          : normalizedVisibility === EPostVisibility.FRIENDS
            ? EPostVisibility.FRIENDS
            : EPostVisibility.PUBLIC;

      if (visibility !== EPostVisibility.PRIVATE) {
        const friendResult = await this.userService.getFriendsByUserId(
          sender.id,
        );
        const friendIds = (friendResult?.friends ?? [])
          .map((friend) => friend.id)
          .filter((friendId) => Boolean(friendId) && friendId !== sender.id);

        if (friendIds.length > 0) {
          const notifyResults = await Promise.allSettled(
            friendIds.map((friendId) =>
              this.notificationsService.createSystemNotification({
                userId: friendId,
                type: ENotiType.CREATE_POST,
                sourceType: ENotiSourceType.POST,
                sourceId: postId,
                content: `${senderName} đã tạo một bài viết mới`,
                url: `/posts/${postId}`,
                metadata: {
                  authorId: sender.id,
                  visibility,
                },
              }),
            ),
          );

          const failedCount = notifyResults.filter(
            (item) => item.status === 'rejected',
          ).length;
          if (failedCount > 0) {
            this.logger.warn(
              `Failed to create ${failedCount}/${friendIds.length} post notifications for postId=${postId}`,
            );
          }
        }
      }
    } catch (error) {
      this.logger.warn(
        `Failed to create notifications for postId=${postId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return result;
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
    return this.postService.getNewsFeed(
      after,
      limit,
      canViewHidden,
      req.user?.sub ?? '',
    );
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
    return this.postService.getPostsByUserId(
      userId,
      after,
      limit,
      canViewHidden,
      req.user?.sub ?? '',
    );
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
    @Req() req: JwtRequest,
    @Param('postId') postId: string,
    @Query('page', new DefaultValuePipe(0), ParseIntPipe) page: number,
    @Query('size', new DefaultValuePipe(20), ParseIntPipe) size: number,
  ) {
    return this.postService.getPostComments(postId, page, size, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post(':postId/comments')
  @HttpCode(HttpStatus.CREATED)
  async createComment(@Param('postId') postId: string, @Body() dto: CreateCommentDto, @Req() req: JwtRequest,) {
    const commenterId = req.user?.sub ?? '';
    const [result, sender, post] = await Promise.all([
      this.postService.createComment(postId, commenterId, dto),
      this.userService.getUserById(commenterId),
      this.postService.getPostById(postId, commenterId).catch(() => null),
    ]);

    if(!postId){
      throw new Error('Post not found!');
    }

    try {
      if (post && post.userId !== commenterId) {
        const senderName = 
          sender.displayName?.trim() || sender.username || 'Một người dùng';

        await this.notificationsService.createNotification({
          userId: post.userId,
          type: ENotiType.COMMENT_POST,
          sourceType: ENotiSourceType.POST,
          sourceId: postId,
          content: `${senderName} đã bình luận bài viết của bạn`,
          url: `/posts/${postId}`,
          metadata: {
            authorId: sender.id,
          },
        });
      }
    } catch (error) {
      this.logger.warn(
        `Failed to create notification for postId=${postId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  @UseGuards(JwtAuthGuard)
  @Post(':postId/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async likePost(@Param('postId') postId: string, @Req() req: JwtRequest) {
    const viewerUserId = req.user?.sub ?? '';
    const [result, sender, post] = await Promise.all([
      this.postService.toggleLike(postId, viewerUserId),
      this.userService.getUserById(viewerUserId),
      this.postService.getPostById(postId, viewerUserId).catch(() => null),
    ]);

    if(!postId){
      throw new Error('Post not found!');
    }

    try {
      if (post && post.userId !== viewerUserId) {
        const senderName =
          sender.displayName?.trim() || sender.username || 'Một người dùng';

        await this.notificationsService.createNotification({
          userId: post.userId,
          type: ENotiType.LIKE_POST,
          sourceType: ENotiSourceType.POST,
          sourceId: postId,
          content: `${senderName} đã thích bài viết của bạn`,
          url: `/posts/${postId}`,
          metadata: {
            authorId: sender.id,
          },
        });
      }
    } catch (error) {
      this.logger.warn(
        `Failed to create notification for postId=${postId}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    return result;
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
  async sharePost(
    @Param('postId') postId: string,
    @Req() req: JwtRequest,
    @Body() dto: SharePostDto,
  ) {
    return this.postService.sharePost(postId, req.user?.sub ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch(':postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updatePost(
    @Param('postId') postId: string,
    @Body() dto: UpdatePostDto,
    @Req() req: JwtRequest,
  ) {
    await this.postService.updatePost(postId, req.user?.sub ?? '', dto);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':postId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deletePost(@Param('postId') postId: string, @Req() req: JwtRequest) {
    await this.postService.deletePost(postId, req.user?.sub ?? '');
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
  async getPost(@Param('id') id: string, @Req() req: JwtRequest) {
    return this.postService.getPostById(id, req.user?.sub ?? '');
  }
}
