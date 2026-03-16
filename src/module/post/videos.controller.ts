import { Controller, DefaultValuePipe, Get, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { PostService } from './post.service';

@Controller('videos')
export class VideosController {
  constructor(private readonly postService: PostService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  async getVideos(
    @Query('after') after?: string,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit?: number,
  ) {
    return this.postService.getVideos(after, limit);
  }
}
