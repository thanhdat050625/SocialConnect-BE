import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { v2 as cloudinary } from 'cloudinary';
import { Repository } from 'typeorm';
import { ENV_VARS } from '../../constants/env.constants';
import { ApiResponse } from '../../core/dto/api-response.dto';
import { MediaRequestDto } from './dto/media.dto';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { CustomException } from '../../core/exceptions/custom.exception';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(MediaObjectEntity)
    private readonly mediaRepository: Repository<MediaObjectEntity>,
  ) {
    cloudinary.config({
      cloud_name: this.configService.get<string>(ENV_VARS.CLOUDINARY_CLOUD_NAME) as string,
      api_key: this.configService.get<string>(ENV_VARS.CLOUDINARY_API_KEY) as string,
      api_secret: this.configService.get<string>(ENV_VARS.CLOUDINARY_API_SECRET) as string,
    });
  }

  getUploadSignature() {
    const timestamp = Math.round(Date.now() / 1000);
    const folderName = this.configService.get<string>(ENV_VARS.CLOUDINARY_FOLDER) as string;
    const tags = 'tmp';

    const paramsToSign = {
      timestamp,
      folder: folderName,
      tags,
    };

    const apiSecret = this.configService.get<string>(ENV_VARS.CLOUDINARY_API_SECRET) as string;
    const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

    return {
      signature,
      timestamp,
      folder: folderName,
      api_key: this.configService.get<string>(ENV_VARS.CLOUDINARY_API_KEY),
      cloud_name: this.configService.get<string>(ENV_VARS.CLOUDINARY_CLOUD_NAME),
      tags,
    };
  }

  async saveMedia(dto: MediaRequestDto): Promise<ApiResponse<any>> {
    try {
      let finalResourceType: string;
      if (dto.resource_type === 'image') {
        finalResourceType = 'image';
      } else if (dto.resource_type === 'video') {
        finalResourceType = dto.is_audio ? 'audio' : 'video';
      } else {
        finalResourceType = 'image';
      }

      const newMedia = this.mediaRepository.create({
        publicId: dto.public_id,
        secureUrl: dto.secure_url,
        resourceType: finalResourceType,
        format: dto.format || undefined,
        width: dto.width || 0,
        height: dto.height || 0,
        bytes: dto.bytes || 0,
        duration: dto.duration || undefined,
        isAudio: dto.is_audio || false,
      });
      await this.mediaRepository.save(newMedia);

      cloudinary.uploader
        .remove_tag('tmp', [dto.public_id], { resource_type: dto.resource_type })
        .catch(err => this.logger.warn(`Cannot remove tmp tag for ${dto.public_id}: ${err?.error?.message ?? JSON.stringify(err)}`));

      return new ApiResponse(true, 'Luu thong tin media thanh cong', newMedia);
    } catch (error) {
      this.logger.error('SAVE_MEDIA_FAILED', error);
      throw new CustomException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        'SAVE_MEDIA_FAILED',
        'Da xay ra loi khi luu thong tin media',
      );
    }
  }

  async cleanupTemporaryMedia(): Promise<any> {
    try {
      const [imageResult, videoResult, rawResult] = await Promise.all([
        cloudinary.api.delete_resources_by_tag('tmp', { resource_type: 'image' }),
        cloudinary.api.delete_resources_by_tag('tmp', { resource_type: 'video' }),
        cloudinary.api.delete_resources_by_tag('tmp', { resource_type: 'raw' }),
      ]);

      return {
        images: imageResult.deleted,
        videos: videoResult.deleted,
        raws: rawResult.deleted,
      };
    } catch (error) {
      this.logger.error('CLEANUP_FAILED', error);
      throw new CustomException(
        HttpStatus.INTERNAL_SERVER_ERROR,
        'CLEANUP_FAILED',
        'Da xay ra loi khi xoa file tam tren Cloudinary',
      );
    }
  }

  @Cron(CronExpression.EVERY_3_HOURS)
  async handleCronCleanup() {
    this.logger.log('[CRON JOB] Auto cleanup tmp Cloudinary resources');
    await this.cleanupTemporaryMedia();
  }
}
