import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../core/dto/api-response.dto';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { MediaRequestDto } from './dto/media.dto';
import { MediaService } from './media.service';

@Controller('media')
@UseGuards(JwtAuthGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Get('signature')
  @HttpCode(HttpStatus.OK)
  getSignature() {
    const data = this.mediaService.getUploadSignature();
    return new ApiResponse(
      true,
      'Lay thong tin upload Cloudinary thanh cong',
      data,
    );
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async addMediaObject(@Body() mediaRequestDto: MediaRequestDto) {
    return this.mediaService.saveMedia(mediaRequestDto);
  }

  @Delete('cleanup-tmp')
  @HttpCode(HttpStatus.OK)
  async forceCleanupTemporaryMedia() {
    const result = await this.mediaService.cleanupTemporaryMedia();
    return new ApiResponse(
      true,
      'Da don dep cac file tam tren Cloudinary',
      result,
    );
  }
}
