import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Post,
  HttpCode,
  ParseIntPipe,
  Query,
  Param,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { PostService } from './post.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { Req } from '@nestjs/common';

type JwtRequest = Request & { user?: { sub?: string } };

@Controller('videos')
export class VideosController {
  constructor(private readonly postService: PostService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getVideos(
    @Req() req: JwtRequest,
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    return this.postService.getVideos(after, limit, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post(':videoId/like')
  @HttpCode(HttpStatus.NO_CONTENT)
  async likeVideo(
    @Param('videoId') videoId: string,
    @Req() req: JwtRequest,
  ): Promise<void> {
    await this.postService.toggleLikeVideo(videoId, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post(':videoId/comments')
  @HttpCode(HttpStatus.CREATED)
  async createVideoComment(
    @Param('videoId') videoId: string,
    @Body() dto: CreateCommentDto,
    @Req() req: JwtRequest,
  ): Promise<void> {
    await this.postService.createVideoComment(
      videoId,
      req.user?.sub ?? '',
      dto,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Post(':videoId/share')
  @HttpCode(HttpStatus.OK)
  async shareVideo(
    @Param('videoId') videoId: string,
    @Req() req: JwtRequest,
  ): Promise<{ postId: string }> {
    return this.postService.shareVideo(videoId, req.user?.sub ?? '');
  }

  @UseGuards(JwtAuthGuard)
  @Post(':videoId/save')
  @HttpCode(HttpStatus.OK)
  async saveVideo(
    @Param('videoId') videoId: string,
    @Req() req: JwtRequest,
  ): Promise<{ saved: boolean }> {
    return this.postService.toggleSaveVideo(videoId, req.user?.sub ?? '');
  }
}
